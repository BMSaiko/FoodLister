'use client';

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { ActionTimeoutError, classifyActionError, type ActionErrorInfo } from '@/libs/errors/actionError';
import { dismissActionToast, showActionToast } from '@/components/ui/common/actionToast';
import { invalidateAfter, type WriteEvent } from './invalidate';
import { currentSessionEpoch } from './session';
import { offlineQueue, type QueuedIntent } from './offlineQueue';
import { connection } from '@/libs/network/connection';

export const ACTION_TIMEOUT_MS = 15_000;

export interface OptimisticActionOptions<TVariables, TContext = unknown> {
  mutationFn: (variables: TVariables, signal: AbortSignal) => Promise<unknown>;
  apply: (client: QueryClient, variables: TVariables) => TContext;
  revert: (client: QueryClient, variables: TVariables, context: TContext) => void;
  event: WriteEvent;
  scope: readonly (readonly unknown[])[];
  action: string;
  resourceKey: (variables: TVariables) => string;
  failureMessage?: (error: ActionErrorInfo) => string;
  timeoutMs?: number;
  queueOffline?: (variables: TVariables) => QueuedIntent[];
}

export interface OptimisticActionResult<TVariables> {
  mutate: (variables: TVariables) => void;
  mutateAsync: (variables: TVariables) => Promise<void>;
  isPending: boolean;
  preview: (variables: TVariables) => void;
  cancelPreview: () => void;
}

function sameVariables<T>(first: T, second: T): boolean {
  if (Object.is(first, second)) return true;
  if (typeof first !== 'object' || first === null || typeof second !== 'object' || second === null) return false;
  const firstKeys = Object.keys(first);
  const secondKeys = Object.keys(second);
  if (firstKeys.length !== secondKeys.length) return false;
  return firstKeys.every(key => Object.is((first as Record<string, unknown>)[key], (second as Record<string, unknown>)[key]));
}

const pendingByClient = new WeakMap<QueryClient, Map<string, number>>();

function groupsOf(client: QueryClient) {
  let groups = pendingByClient.get(client);
  if (groups === undefined) {
    groups = new Map();
    pendingByClient.set(client, groups);
  }
  return groups;
}

function addPending(client: QueryClient, group: string) {
  const groups = groupsOf(client);
  groups.set(group, (groups.get(group) ?? 0) + 1);
}

function dropPending(client: QueryClient, group: string) {
  const groups = groupsOf(client);
  const remaining = (groups.get(group) ?? 1) - 1;
  if (remaining <= 0) groups.delete(group);
  else groups.set(group, remaining);
  return remaining;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, onTimeout: () => void): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      onTimeout();
      reject(new ActionTimeoutError());
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export function useOptimisticAction<TVariables, TContext = unknown>(
  options: OptimisticActionOptions<TVariables, TContext>,
): OptimisticActionResult<TVariables> {
  const client = useQueryClient();
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const pendingRef = useRef(0);
  const [isPending, setIsPending] = useState(false);
  const syncPending = useCallback(() => {
    if (mountedRef.current) setIsPending(pendingRef.current > 0);
  }, []);

  const [, forceRender] = useReducer((count: number) => count + 1, 0);

  const previewRef = useRef<{ epoch: number; variables: TVariables; context: TContext } | null>(null);

  const cancelPreview = useCallback(() => {
    const pending = previewRef.current;
    if (pending === null) return;
    previewRef.current = null;
    if (pending.epoch === currentSessionEpoch()) {
      optionsRef.current.revert(client, pending.variables, pending.context);
    }
    forceRender();
  }, [client]);

  const preview = useCallback((variables: TVariables) => {
    if (previewRef.current !== null) return;
    const context = optionsRef.current.apply(client, variables);
    previewRef.current = { epoch: currentSessionEpoch(), variables, context };
    forceRender();
  }, [client]);

  useEffect(() => () => {
    const pending = previewRef.current;
    previewRef.current = null;
    if (pending !== null && pending.epoch === currentSessionEpoch()) {
      optionsRef.current.revert(client, pending.variables, pending.context);
    }
  }, [client]);

  const mutateRef = useRef<(variables: TVariables) => void>(() => {});

  const mutateAsync = useCallback(async (variables: TVariables): Promise<void> => {
    const current = optionsRef.current;
    const epoch = currentSessionEpoch();
    const group = current.resourceKey(variables);
    const toastId = `action:${current.action}:${group}`;
    await Promise.all(current.scope.map(queryKey => client.cancelQueries({ queryKey })));
    addPending(client, group);
    pendingRef.current += 1;
    syncPending();
    const controller = new AbortController();
    let timedOut = false;
    let context: TContext | undefined;
    let revertTarget: TContext | undefined;
    let hasRevertTarget = false;
    let applied = false;
    let succeeded = false;
    try {
      const pending = previewRef.current;
      previewRef.current = null;
      if (pending !== null && pending.epoch === epoch) {
        if (sameVariables(pending.variables, variables)) {
          revertTarget = pending.context;
          hasRevertTarget = true;
        } else {
          current.revert(client, pending.variables, pending.context);
        }
      }
      context = current.apply(client, variables);
      applied = true;
      if (!hasRevertTarget) revertTarget = context;
      const intents = current.queueOffline?.(variables);
      if (intents !== undefined) {
        if (connection.isOffline() && offlineQueue.enqueue(intents)) {
          dismissActionToast(toastId);
          return;
        }
        offlineQueue.discard(intents);
      }
      await withTimeout(
        current.mutationFn(variables, controller.signal),
        current.timeoutMs ?? ACTION_TIMEOUT_MS,
        () => {
          timedOut = true;
          controller.abort();
        },
      );
      if (currentSessionEpoch() === epoch) dismissActionToast(toastId);
      succeeded = true;
    } catch (error) {
      if (currentSessionEpoch() !== epoch) return;
      const failure = timedOut ? classifyActionError(new ActionTimeoutError()) : classifyActionError(error);
      const unsent = applied && failure.kind === 'network' ? current.queueOffline?.(variables) : undefined;
      if (unsent !== undefined && offlineQueue.enqueue(unsent)) {
        dismissActionToast(toastId);
        return;
      }
      if (applied) current.revert(client, variables, revertTarget as TContext);
      showActionToast(toastId, {
        kind: failure.kind,
        message: current.failureMessage?.(failure),
        retryable: failure.retryable,
        signIn: failure.signIn,
        onRetry: () => {
          mutateRef.current(variables);
        },
      });
    } finally {
      const remaining = dropPending(client, group);
      pendingRef.current -= 1;
      syncPending();
      if (succeeded && remaining === 0 && currentSessionEpoch() === epoch) {
        void invalidateAfter(client, current.event);
      }
    }
  }, [client, syncPending]);

  mutateRef.current = variables => {
    void mutateAsync(variables);
  };

  const mutate = useCallback((variables: TVariables) => {
    mutateRef.current(variables);
  }, []);

  return { mutate, mutateAsync, isPending, preview, cancelPreview };
}