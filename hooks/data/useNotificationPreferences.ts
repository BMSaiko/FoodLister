'use client';

import { useCallback, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthUser } from '@/hooks/auth/useAuthUser';
import { fetchJson, HttpError } from '@/libs/query/fetcher';
import { queryKeys, ANONYMOUS_VIEWER } from '@/libs/query/keys';
import { useOptimisticAction } from '@/libs/query/optimistic';
import { offlineQueue, queueKey } from '@/libs/query/offlineQueue';
import { DesiredStateQueue } from '@/libs/query/desiredState';

export interface NotificationPreferences {
  email_notifications: boolean;
  push_notifications: boolean;
  meal_invitations: boolean;
  collaborator_updates: boolean;
  list_activity: boolean;
  system_updates: boolean;
  weekly_digest: boolean;
}

const defaultPreferences: NotificationPreferences = {
  email_notifications: true,
  push_notifications: false,
  meal_invitations: true,
  collaborator_updates: true,
  list_activity: true,
  system_updates: true,
  weekly_digest: false,
};

type PreferenceKey = keyof NotificationPreferences;

function keysOf(vars: Partial<NotificationPreferences>): PreferenceKey[] {
  return (Object.keys(vars) as PreferenceKey[]).sort();
}

async function sendPreferences(next: NotificationPreferences, signal: AbortSignal): Promise<void> {
  const res = await fetch('/api/notifications/preferences', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(next),
    signal,
  });
  if (!res.ok) {
    const payload = await res.json().catch(() => null);
    throw new HttpError(res.status, typeof payload?.error === 'string' ? payload.error : undefined);
  }
}

export function useNotificationPreferences() {
  const { user } = useAuthUser();
  const client = useQueryClient();
  const viewer = user?.id ?? ANONYMOUS_VIEWER;
  const queryKey = useMemo(() => queryKeys.viewer(viewer, 'notifications', 'preferences'), [viewer]);
  const queue = useRef(new DesiredStateQueue<NotificationPreferences>());
  const saveOutcome = useRef(true);

  const { data, isFetching, error: queryError, refetch } = useQuery<NotificationPreferences>({
    queryKey,
    enabled: Boolean(user),
    queryFn: async ({ signal }) => {
      const result = await fetchJson<{ data?: Partial<NotificationPreferences> }>('/api/notifications/preferences', { signal });
      return { ...defaultPreferences, ...(result.data ?? {}) };
    },
  });

  const preferences = data ?? defaultPreferences;

  const { mutate: mutateSave, mutateAsync: saveAsync, isPending } = useOptimisticAction<
    Partial<NotificationPreferences>,
    NotificationPreferences | undefined
  >({
    mutationFn: async (vars, signal) => {
      const current = client.getQueryData<NotificationPreferences>(queryKey) ?? defaultPreferences;
      const next = { ...current, ...vars };
      const resource = keysOf(vars).join(',');
      saveOutcome.current = false;
      try {
        await queue.current.run(resource, next, intent => sendPreferences(intent, signal));
        saveOutcome.current = true;
      } catch (err) {
        saveOutcome.current = false;
        throw err;
      }
    },
    apply: (cacheClient, vars) => {
      const current = cacheClient.getQueryData<NotificationPreferences>(queryKey) ?? defaultPreferences;
      cacheClient.setQueryData(queryKey, { ...current, ...vars });
      return current;
    },
    revert: (cacheClient, vars, previous) => {
      if (previous === undefined) return;
      cacheClient.setQueryData<NotificationPreferences>(queryKey, cur => {
        if (!cur) return cur;
        const restored = { ...cur };
        keysOf(vars).forEach(key => {
          restored[key] = previous[key];
        });
        return restored;
      });
    },
    event: 'notification',
    scope: [queryKey],
    action: 'preferences',
    queueOffline: vars => keysOf(vars).map(key => ({ type: 'preference', ids: [key], desired: Boolean(vars[key]) })),
    resourceKey: vars => `preferences:${keysOf(vars).join(',')}`,
  });

  const fetchPreferences = useCallback(async (): Promise<void> => {
    await refetch();
  }, [refetch]);

  const savePreferences = useCallback(async (partial: Partial<NotificationPreferences>): Promise<boolean> => {
    if (!user) return false;
    await saveAsync(partial);
    return saveOutcome.current || keysOf(partial).every(key => offlineQueue.has(queueKey('preference', [key])));
  }, [user, saveAsync]);

  const togglePreference = useCallback(async (key: PreferenceKey): Promise<void> => {
    if (!user) return;
    const current = client.getQueryData<NotificationPreferences>(queryKey) ?? defaultPreferences;
    mutateSave({ [key]: !current[key] });
  }, [user, client, queryKey, mutateSave]);

  return {
    preferences,
    loading: isFetching || isPending,
    error: queryError ? 'Erro ao carregar preferências' : null,
    fetchPreferences,
    savePreferences,
    togglePreference,
  };
}
