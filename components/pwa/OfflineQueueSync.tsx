'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLanguage } from '@/contexts';
import { dismissActionToast, showActionToast } from '@/components/ui/common/actionToast';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { classifyActionError } from '@/libs/errors/actionError';
import { connection } from '@/libs/network/connection';
import { HttpError } from '@/libs/query/fetcher';
import { invalidateAfter } from '@/libs/query/invalidate';
import { offlineQueue, queueKey, QUEUED_EVENTS } from '@/libs/query/offlineQueue';
import { onUserDataCleared } from '@/utils/userDataStorage';

const STALE_TOAST_ID = 'offline-queue:stale';
const AUTH_TOAST_ID = 'offline-queue:unauthorized';
const FIRST_DELAY_MS = 5000;
const MAX_DELAY_MS = 30000;

export default function OfflineQueueSync() {
  const { t } = useLanguage();
  const client = useQueryClient();
  const viewerId = useViewerId();
  const readyRef = useRef(false);
  const tRef = useRef(t);
  tRef.current = t;

  const flush = useCallback(async function flushQueue(includeStale = false) {
    if (!readyRef.current || connection.isOffline() || offlineQueue.pending().length === 0) return;
    const report = await offlineQueue.flush({ includeStale });
    const events = new Set([...report.sent, ...report.failed.map(failure => failure.action)].map(action => QUEUED_EVENTS[action.type]));
    events.forEach(event => void invalidateAfter(client, event));
    report.failed.forEach(({ action, status }) => {
      const failure = classifyActionError(new HttpError(status));
      showActionToast(`offline-queue:${queueKey(action.type, action.ids)}`, {
        kind: failure.kind,
        retryable: false,
      });
    });
    if (report.unauthorized) showActionToast(AUTH_TOAST_ID, { kind: 'unauthorized', retryable: false, signIn: true });
    else dismissActionToast(AUTH_TOAST_ID);
    if (report.stale === 0) {
      dismissActionToast(STALE_TOAST_ID);
      return;
    }
    showActionToast(STALE_TOAST_ID, {
      message: tRef.current('Há ações por enviar há mais de 1 hora.'),
      retryable: true,
      retryLabel: tRef.current('Enviar agora'),
      onRetry: () => void flushQueue(true),
      onDiscard: () => {
        offlineQueue.clear();
        dismissActionToast(STALE_TOAST_ID);
        void client.invalidateQueries();
      },
    });
  }, [client]);

  useEffect(() => {
    if (viewerId === undefined) return;
    readyRef.current = true;
    offlineQueue.setViewer(viewerId);
    void flush();
  }, [viewerId, flush]);

  useEffect(() => onUserDataCleared(() => offlineQueue.clear()), []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let delay = FIRST_DELAY_MS;
    const schedule = () => {
      if (offlineQueue.pending().length === 0) delay = FIRST_DELAY_MS;
      if (timer !== null || connection.isOffline() || offlineQueue.pending().length === 0) return;
      timer = setTimeout(() => {
        timer = null;
        delay = Math.min(delay * 2, MAX_DELAY_MS);
        void flush().then(schedule);
      }, delay);
    };
    let wasOffline = connection.isOffline();
    const unsubscribeConnection = connection.subscribe(() => {
      const offline = connection.isOffline();
      if (wasOffline && !offline) void flush().then(schedule);
      wasOffline = offline;
    });
    const unsubscribeQueue = offlineQueue.subscribe(schedule);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void flush();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      if (timer !== null) clearTimeout(timer);
      unsubscribeConnection();
      unsubscribeQueue();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [flush]);

  return null;
}
