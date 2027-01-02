import type { WriteEvent } from './invalidate';
import { ANONYMOUS_VIEWER } from './keys';

export type QueuedType = 'like' | 'follow' | 'list-item' | 'meal-answer' | 'notification-read' | 'preference';

export interface QueuedIntent {
  type: QueuedType;
  ids: string[];
  desired: boolean | string;
}

export interface QueuedAction extends QueuedIntent {
  userId: string;
  at: number;
}

export interface FlushFailure {
  action: QueuedAction;
  status: number;
}

export interface FlushReport {
  sent: QueuedAction[];
  failed: FlushFailure[];
  stale: number;
  unauthorized: boolean;
}

interface QueueReply {
  ok: boolean;
  status: number;
  headers: { get: (name: string) => string | null };
}

interface QueueDependencies {
  request: (url: string, init: RequestInit) => Promise<QueueReply>;
  wait: (ms: number) => Promise<void>;
  now: () => number;
  storage: () => Storage | undefined;
}

export const QUEUE_STORAGE_KEY = 'foodlister:offline-queue';
export const QUEUE_MAX_AGE_MS = 60 * 60 * 1000;
const MAX_RETRIES = 3;
const FIRST_RETRY_MS = 1000;
const MAX_RETRY_MS = 30_000;
const REQUEST_TIMEOUT_MS = 15_000;

export const QUEUED_EVENTS: Record<QueuedType, WriteEvent> = {
  like: 'list',
  follow: 'follow',
  'list-item': 'list',
  'meal-answer': 'meal',
  'notification-read': 'notification',
  preference: 'notification',
};

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const REQUESTS: Record<QueuedType, (action: QueuedAction) => [string, RequestInit]> = {
  like: ({ ids, desired }) => [`/api/lists/${ids[0]}/like`, json('POST', { liked: desired })],
  follow: ({ ids, desired }) => [`/api/users/${ids[0]}/follow`, json('POST', { following: desired })],
  'list-item': ({ ids, desired }) =>
    desired
      ? [`/api/lists/${ids[0]}/restaurants`, json('POST', { restaurantId: ids[1] })]
      : [`/api/lists/${ids[0]}/restaurants/${ids[1]}`, { method: 'DELETE' }],
  'meal-answer': ({ ids, desired }) => ['/api/meals/participants', json('PATCH', { mealId: ids[0], status: desired })],
  'notification-read': ({ ids }) => ['/api/notifications', json('PATCH', { notificationId: ids[0], read: true })],
  preference: ({ ids, desired }) => ['/api/notifications/preferences', json('PUT', { [ids[0]]: desired })],
};

const alreadyDone = ({ type, desired }: QueuedAction, status: number) =>
  type === 'list-item' && status === (desired ? 409 : 404);

export const queueKey = (type: QueuedType, ids: readonly string[]) => [type, ...ids].join(':');

const keyOf = (action: QueuedIntent) => queueKey(action.type, action.ids);

export function createOfflineQueue({ request, wait, now, storage }: QueueDependencies) {
  let viewer: string | null = null;
  let entries: QueuedAction[] | null = null;
  let flushing: Promise<FlushReport> | null = null;
  let sendingKey: string | null = null;
  const listeners = new Set<() => void>();

  const read = (): QueuedAction[] => {
    if (entries !== null) return entries;
    try {
      const stored: unknown = JSON.parse(storage()?.getItem(QUEUE_STORAGE_KEY) ?? '[]');
      entries = Array.isArray(stored) ? (stored as QueuedAction[]) : [];
    } catch {
      entries = [];
    }
    return entries;
  };

  const write = (next: QueuedAction[]) => {
    entries = next;
    try {
      if (next.length === 0) storage()?.removeItem(QUEUE_STORAGE_KEY);
      else storage()?.setItem(QUEUE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      entries = next;
    }
    listeners.forEach(listener => listener());
  };

  const remove = (key: string) => {
    if (read().some(action => keyOf(action) === key)) write(read().filter(action => keyOf(action) !== key));
  };

  const setViewer = (viewerId: string) => {
    viewer = viewerId === ANONYMOUS_VIEWER ? null : viewerId;
    const own = read().filter(action => action.userId === viewer);
    if (own.length !== read().length) write(own);
  };

  const enqueue = (intents: readonly QueuedIntent[]): boolean => {
    const userId = viewer;
    if (userId === null) return false;
    const next = [...read()];
    for (const intent of intents) {
      const key = keyOf(intent);
      const index = next.findIndex(action => keyOf(action) === key);
      const action: QueuedAction = { type: intent.type, ids: [...intent.ids], desired: intent.desired, userId, at: now() };
      if (index === -1) next.push(action);
      else if (typeof intent.desired === 'boolean' && next[index].desired !== intent.desired && sendingKey !== key) next.splice(index, 1);
      else next[index] = action;
    }
    write(next);
    return true;
  };

  const discard = (intents: readonly QueuedIntent[]) => intents.forEach(intent => remove(keyOf(intent)));

  const attempt = async (action: QueuedAction): Promise<QueueReply | null> => {
    const [url, init] = REQUESTS[action.type](action);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      return await request(url, { ...init, credentials: 'include', signal: controller.signal });
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  const deliver = async (action: QueuedAction): Promise<QueueReply | null> => {
    for (let retry = 0; ; retry += 1) {
      const reply = await attempt(action);
      if (reply === null || (reply.status !== 429 && reply.status < 500) || retry === MAX_RETRIES) return reply;
      const after = Number(reply.headers.get('Retry-After')) * 1000;
      await wait(Math.min(after > 0 ? after : FIRST_RETRY_MS * 2 ** retry, MAX_RETRY_MS));
      if (action.userId !== viewer) return null;
    }
  };

  const run = async (includeStale: boolean): Promise<FlushReport> => {
    const report: FlushReport = { sent: [], failed: [], stale: 0, unauthorized: false };
    const stale = new Set<string>();
    for (;;) {
      const action = read().find(
        entry => entry.userId === viewer && !stale.has(keyOf(entry)),
      );
      if (action === undefined) break;
      const key = keyOf(action);
      if (!includeStale && now() - action.at > QUEUE_MAX_AGE_MS) {
        stale.add(key);
        continue;
      }
      sendingKey = key;
      const reply = await deliver(action);
      sendingKey = null;
      if (reply === null) break;
      if (reply.status === 401) {
        report.unauthorized = true;
        break;
      }
      const delivered = reply.ok || alreadyDone(action, reply.status);
      const current = read().find(entry => keyOf(entry) === key);
      if (current !== undefined && current.desired !== action.desired && delivered) continue;
      remove(key);
      if (delivered) report.sent.push(action);
      else report.failed.push({ action, status: reply.status });
    }
    report.stale = stale.size;
    return report;
  };

  const flush = ({ includeStale = false }: { includeStale?: boolean } = {}): Promise<FlushReport> => {
    flushing ??= run(includeStale).finally(() => {
      flushing = null;
      sendingKey = null;
    });
    return flushing;
  };

  return {
    setViewer,
    enqueue,
    discard,
    flush,
    clear: () => write([]),
    pending: (): readonly QueuedAction[] => read(),
    has: (key: string) => read().some(action => keyOf(action) === key),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const offlineQueue = createOfflineQueue({
  request: (url, init) => fetch(url, init),
  wait: ms => new Promise(resolve => setTimeout(resolve, ms)),
  now: () => Date.now(),
  storage: () => (typeof window === 'undefined' ? undefined : window.sessionStorage),
});
