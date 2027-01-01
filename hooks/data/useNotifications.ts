'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthUser } from '@/hooks/auth/useAuthUser';
import { fetchJson, HttpError } from '@/libs/query/fetcher';
import { queryKeys, ANONYMOUS_VIEWER } from '@/libs/query/keys';
import { useOptimisticAction } from '@/libs/query/optimistic';
import { DesiredStateQueue } from '@/libs/query/desiredState';
import type { Notification, NotificationType } from '@/types/notification';

interface UseNotificationsOptions {
  unreadOnly?: boolean;
  types?: NotificationType[];
  limit?: number;
  polling?: boolean;
  pollingInterval?: number;
}

interface UseNotificationsReturn {
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  fetchNotifications: (append?: boolean) => Promise<void>;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (notificationId: string) => Promise<void>;
  previewMarkAsRead: (notificationId: string) => void;
  cancelReadPreview: () => void;
  previewDelete: (notificationId: string) => void;
  cancelDeletePreview: () => void;
  hasMore: boolean;
  loadMore: () => Promise<void>;
}

interface NotificationsCache {
  items: Notification[];
  unreadCount: number;
}

const MAX_POLLING_INTERVAL = 300000;

const EMPTY: NotificationsCache = { items: [], unreadCount: 0 };

function signatureOf(cache: NotificationsCache | undefined): string {
  const items = cache?.items ?? [];
  return `${cache?.unreadCount ?? 0}:${items[0]?.id ?? ''}:${items.length}`;
}

async function sendNotificationWrite(method: string, body: unknown, signal: AbortSignal): Promise<void> {
  const res = await fetch('/api/notifications', {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const payload = await res.json().catch(() => null);
    throw new HttpError(res.status, typeof payload?.error === 'string' ? payload.error : undefined);
  }
}

export function useNotifications(options: UseNotificationsOptions = {}): UseNotificationsReturn {
  const {
    unreadOnly = false,
    types,
    limit = 50,
    polling = true,
    pollingInterval = 30000,
  } = options;

  const client = useQueryClient();
  const { user } = useAuthUser();
  const viewer = user?.id ?? ANONYMOUS_VIEWER;
  const queryKey = useMemo(() => queryKeys.viewer(viewer, 'notifications'), [viewer]);

  const queue = useRef(new DesiredStateQueue<unknown>());
  const offsetRef = useRef(0);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const typeKey = types && types.length > 0 ? types.join(',') : '';
  const baseUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.set('limit', String(limit));
    if (unreadOnly) params.set('unreadOnly', 'true');
    if (typeKey) typeKey.split(',').forEach(t => params.append('type', t));
    return `/api/notifications?${params.toString()}`;
  }, [limit, unreadOnly, typeKey]);

  const { data, error: queryError, isFetching, refetch } = useQuery<NotificationsCache>({
    queryKey,
    enabled: Boolean(user),
    queryFn: async ({ signal }) => {
      const result = await fetchJson<{ data: Notification[]; unreadCount: number }>(
        `${baseUrl}&offset=0`,
        { signal },
      );
      return { items: result.data ?? [], unreadCount: result.unreadCount ?? 0 };
    },
  });

  const cache = data ?? EMPTY;
  const notifications = cache.items;
  const unreadCount = cache.unreadCount;

  const refetchRef = useRef(refetch);
  refetchRef.current = refetch;
  const signatureRef = useRef('');

  const loadMore = useCallback(async () => {
    if (!user || !hasMore) return;
    try {
      const result = await fetchJson<{ data: Notification[] }>(
        `${baseUrl}&offset=${offsetRef.current}`,
      );
      const extra = result.data ?? [];
      client.setQueryData<NotificationsCache>(queryKey, current => ({
        items: [...(current?.items ?? []), ...extra],
        unreadCount: current?.unreadCount ?? 0,
      }));
      setHasMore(extra.length >= limit);
      offsetRef.current += extra.length;
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar notificações');
    }
  }, [user, hasMore, baseUrl, limit, client, queryKey]);

  const fetchNotifications = useCallback(async (append = false) => {
    if (!user) return;
    if (append) {
      await loadMore();
      return;
    }
    offsetRef.current = 0;
    setHasMore(false);
    await refetchRef.current();
  }, [user, loadMore]);

  useEffect(() => {
    if (data) {
      setHasMore(data.items.length >= limit);
      offsetRef.current = data.items.length;
      signatureRef.current = signatureOf(data);
    }
  }, [data, limit]);

  useEffect(() => {
    if (!user || !polling) return;

    let delay = pollingInterval;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    const clear = () => {
      if (timer) clearTimeout(timer);
      timer = null;
    };

    const schedule = () => {
      clear();
      if (stopped || document.hidden) return;
      timer = setTimeout(tick, delay);
    };

    const tick = async () => {
      timer = null;
      const before = signatureRef.current;
      try {
        const result = await refetchRef.current();
        const after = signatureOf(result.data);
        signatureRef.current = after;
        delay = after === before ? Math.min(delay * 2, MAX_POLLING_INTERVAL) : pollingInterval;
      } catch {
        // refetch cancelado por uma escrita otimista: mantém o intervalo atual
      }
      schedule();
    };

    const handleVisibility = () => {
      if (document.hidden) {
        clear();
      } else {
        delay = pollingInterval;
        void tick();
      }
    };

    schedule();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      stopped = true;
      clear();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user, polling, pollingInterval]);

  const { mutate: mutateRead, preview: previewRead, cancelPreview: cancelReadPreview } = useOptimisticAction<{ id: string }, boolean | undefined>({
    mutationFn: async ({ id }, signal) => {
      await queue.current.run(`read:${id}`, true, () => sendNotificationWrite('PATCH', { notificationId: id, read: true }, signal));
    },
    apply: (cacheClient, { id }) => {
      const current = cacheClient.getQueryData<NotificationsCache>(queryKey);
      const target = current?.items.find(n => n.id === id);
      if (!current || !target || target.read) return undefined;
      cacheClient.setQueryData<NotificationsCache>(queryKey, cur => cur ? {
        items: cur.items.map(n => (n.id === id ? { ...n, read: true } : n)),
        unreadCount: Math.max(0, cur.unreadCount - 1),
      } : cur);
      return true;
    },
    revert: (cacheClient, _vars, wasUnread) => {
      if (!wasUnread) return;
      cacheClient.setQueryData<NotificationsCache>(queryKey, cur => cur ? {
        items: cur.items.map(n => (n.id === _vars.id ? { ...n, read: false } : n)),
        unreadCount: cur.unreadCount + 1,
      } : cur);
    },
    event: 'notification',
    scope: [queryKey],
    action: 'read',
    queueOffline: ({ id }) => [{ type: 'notification-read', ids: [id], desired: true }],
    resourceKey: ({ id }) => `notification:${id}`,
  });

  const { mutate: mutateReadAll } = useOptimisticAction<Record<string, never>, NotificationsCache | undefined>({
    mutationFn: async (_vars, signal) => {
      await queue.current.run('read:all', true, () => sendNotificationWrite('PATCH', {}, signal));
    },
    apply: (cacheClient) => {
      const previous = cacheClient.getQueryData<NotificationsCache>(queryKey);
      if (!previous || previous.unreadCount === 0) return previous;
      cacheClient.setQueryData<NotificationsCache>(queryKey, cur => cur ? {
        items: cur.items.map(n => (n.read ? n : { ...n, read: true })),
        unreadCount: 0,
      } : cur);
      return previous;
    },
    revert: (cacheClient, _vars, previous) => {
      if (previous !== undefined) cacheClient.setQueryData(queryKey, previous);
    },
    event: 'notification',
    scope: [queryKey],
    action: 'read-all',
    resourceKey: () => 'all',
  });

  const { mutate: mutateDelete, preview: previewDeleteAction, cancelPreview: cancelDeletePreviewAction } = useOptimisticAction<{ id: string }, { item: Notification; index: number; wasUnread: boolean } | undefined>({
    mutationFn: async ({ id }, signal) => {
      try {
        await queue.current.run(`delete:${id}`, true, () => sendNotificationWrite('DELETE', { notificationId: id }, signal));
      } catch (err) {
        if (err instanceof HttpError && err.status === 404) return;
        throw err;
      }
    },
    apply: (cacheClient, { id }) => {
      const current = cacheClient.getQueryData<NotificationsCache>(queryKey);
      const index = current?.items.findIndex(n => n.id === id) ?? -1;
      if (!current || index === -1) return undefined;
      const item = current.items[index];
      const wasUnread = !item.read;
      cacheClient.setQueryData<NotificationsCache>(queryKey, cur => cur ? {
        items: cur.items.filter(n => n.id !== id),
        unreadCount: wasUnread ? Math.max(0, cur.unreadCount - 1) : cur.unreadCount,
      } : cur);
      return { item, index, wasUnread };
    },
    revert: (cacheClient, _vars, context) => {
      if (!context) return;
      const { item, index, wasUnread } = context;
      cacheClient.setQueryData<NotificationsCache>(queryKey, cur => {
        if (!cur || cur.items.some(n => n.id === item.id)) return cur;
        const items = [...cur.items];
        items.splice(Math.min(index, items.length), 0, item);
        return { items, unreadCount: wasUnread ? cur.unreadCount + 1 : cur.unreadCount };
      });
    },
    event: 'notification',
    scope: [queryKey],
    action: 'delete',
    resourceKey: ({ id }) => `notification:${id}`,
  });

  const markAsRead = useCallback(async (notificationId: string) => {
    mutateRead({ id: notificationId });
  }, [mutateRead]);

  const markAllAsRead = useCallback(async () => {
    mutateReadAll({});
  }, [mutateReadAll]);

  const deleteNotification = useCallback(async (notificationId: string) => {
    mutateDelete({ id: notificationId });
  }, [mutateDelete]);

  const previewMarkAsRead = useCallback((notificationId: string) => {
    previewRead({ id: notificationId });
  }, [previewRead]);

  const previewDelete = useCallback((notificationId: string) => {
    previewDeleteAction({ id: notificationId });
  }, [previewDeleteAction]);

  const queryErrorMessage = queryError
    ? queryError instanceof Error
      ? queryError.message
      : 'Erro ao carregar notificações'
    : null;

  return {
    notifications,
    unreadCount,
    loading: isFetching,
    error: queryErrorMessage ?? error,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    previewMarkAsRead,
    cancelReadPreview,
    previewDelete,
    cancelDeletePreview: cancelDeletePreviewAction,
    hasMore,
    loadMore,
  };
}

export default useNotifications;