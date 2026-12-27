import { act, renderHook } from '@testing-library/react';
import { toast } from 'react-toastify';
import { useNotifications } from '@/hooks/data/useNotifications';
import { queryKeys } from '@/libs/query/keys';
import { ACTION_TIMEOUT_MS } from '@/libs/query/optimistic';
import { createTestClient, withClient } from '../../helpers/queryWrapper';
import type { Notification } from '@/types/notification';

jest.mock('@/hooks/auth/useAuthUser', () => {
  const value = { user: { id: 'u1' } };
  return { useAuthUser: () => value };
});

jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), {
    isActive: jest.fn(() => false),
    update: jest.fn(),
    dismiss: jest.fn(),
  }),
}));

const toastMock = toast as unknown as jest.Mock;
const KEY = queryKeys.viewer('u1', 'notifications');

interface Cache {
  items: Notification[];
  unreadCount: number;
}

const jsonResponse = (body: unknown, ok = true, status = 200) => ({
  ok,
  status,
  json: () => Promise.resolve(body),
});

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(res => {
    resolve = res;
  });
  return { promise, resolve };
};

function makeNotification(id: string, read = false): Notification {
  return {
    id,
    user_id: 'u1',
    type: 'system',
    title: `titulo-${id}`,
    message: `mensagem-${id}`,
    link: null,
    read,
    created_at: '2026-12-26T00:00:00Z',
    updated_at: '2026-12-26T00:00:00Z',
  };
}

let serverItems: Notification[] = [];

const serverUnread = () => serverItems.filter(n => !n.read).length;

function serverHandler(url: string, opts: { method?: string; body?: string } = {}): any {
  const path = String(url).split('?')[0];
  const method = opts.method ?? 'GET';
  if (path !== '/api/notifications') return jsonResponse({ error: 'not found' }, false, 404);
  if (method === 'GET') return jsonResponse({ data: serverItems, unreadCount: serverUnread() });
  if (method === 'PATCH') {
    const body = JSON.parse(opts.body ?? '{}');
    if (body.notificationId) {
      serverItems = serverItems.map(n => (n.id === body.notificationId ? { ...n, read: true } : n));
    } else {
      serverItems = serverItems.map(n => ({ ...n, read: true }));
    }
    return jsonResponse({ success: true });
  }
  if (method === 'DELETE') {
    const body = JSON.parse(opts.body ?? '{}');
    if (!serverItems.some(n => n.id === body.notificationId)) {
      return jsonResponse({ error: 'gone' }, false, 404);
    }
    serverItems = serverItems.filter(n => n.id !== body.notificationId);
    return jsonResponse({ success: true });
  }
  return jsonResponse({ error: 'not found' }, false, 404);
}

function setupFetch(handler: (url: string, opts: any) => any = serverHandler) {
  const fetchMock = jest.fn((url: string, opts: any = {}) => {
    const method = opts?.method ?? 'GET';
    if (method === 'GET') return Promise.resolve(handler(url, opts));
    const signal: AbortSignal | undefined = opts?.signal;
    if (signal?.aborted) return Promise.reject(new Error('Aborted'));
    return new Promise<any>((resolve, reject) => {
      signal?.addEventListener('abort', () => reject(new Error('Aborted')), { once: true });
      Promise.resolve(handler(url, opts)).then(resolve, reject);
    });
  });
  (global as any).fetch = fetchMock;
  return fetchMock;
}

const DEFAULT_ITEMS = [makeNotification('n1'), makeNotification('n2', true)];

function setup(initial: Notification[] = DEFAULT_ITEMS) {
  serverItems = initial;
  const client = createTestClient();
  const { result } = renderHook(() => useNotifications(), { wrapper: withClient(client) });
  return { client, result };
}

async function settle() {
  await act(async () => {
    for (let i = 0; i < 50; i++) await Promise.resolve();
  });
}

const cacheOf = (client: ReturnType<typeof createTestClient>) => client.getQueryData<Cache>(KEY)!;

beforeEach(() => {
  jest.clearAllMocks();
  toastMock.isActive.mockReturnValue(false);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('useNotifications — ações imediatas', () => {
  it('marca como lida no instante do toque e envia o PATCH', async () => {
    const fetchMock = setupFetch();
    const { client, result } = setup();
    await settle();
    expect(cacheOf(client).unreadCount).toBe(1);
    act(() => {
      result.current.markAsRead('n1');
    });
    await settle();
    const data = cacheOf(client);
    expect(data.unreadCount).toBe(0);
    expect(data.items.find(n => n.id === 'n1')!.read).toBe(true);
    expect(result.current.notifications.find(n => n.id === 'n1')!.read).toBe(true);
    const patch = fetchMock.mock.calls.find(([, opts]: any) => opts?.method === 'PATCH');
    expect(patch).toBeDefined();
    expect(JSON.parse(patch![1].body)).toEqual({ notificationId: 'n1', read: true });
  });

  it('marcar como lida não espera pela resposta', async () => {
    const gate = deferred<any>();
    setupFetch((url, opts) =>
      opts?.method === 'PATCH' ? gate.promise.then(() => serverHandler(url, opts)) : serverHandler(url, opts),
    );
    const { client, result } = setup();
    await settle();
    act(() => {
      result.current.markAsRead('n1');
    });
    await settle();
    expect(cacheOf(client).unreadCount).toBe(0);
    gate.resolve(undefined);
    await settle();
    expect(cacheOf(client).unreadCount).toBe(0);
  });

  it('ler todas marca tudo no instante do toque e envia PATCH vazio', async () => {
    const fetchMock = setupFetch();
    const { client, result } = setup([makeNotification('n1'), makeNotification('n2')]);
    await settle();
    act(() => {
      result.current.markAllAsRead();
    });
    await settle();
    const data = cacheOf(client);
    expect(data.unreadCount).toBe(0);
    expect(data.items.every(n => n.read)).toBe(true);
    const patch = fetchMock.mock.calls.find(([, opts]: any) => opts?.method === 'PATCH');
    expect(JSON.parse(patch![1].body)).toEqual({});
  });

  it('500 em ler todas repõe o snapshot e avisa uma vez', async () => {
    setupFetch((url, opts) =>
      opts?.method === 'PATCH' ? jsonResponse({ error: 'no' }, false, 500) : serverHandler(url, opts),
    );
    const { client, result } = setup([makeNotification('n1'), makeNotification('n2')]);
    await settle();
    act(() => {
      result.current.markAllAsRead();
    });
    await settle();
    const data = cacheOf(client);
    expect(data.unreadCount).toBe(2);
    expect(data.items.every(n => !n.read)).toBe(true);
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:read-all:all');
    expect(toastMock.mock.calls[0][1].autoClose).toBe(false);
  });

  it('eliminar remove no instante do toque e ajusta o contador', async () => {
    const fetchMock = setupFetch();
    const { client, result } = setup([makeNotification('n1'), makeNotification('n2', true), makeNotification('n3')]);
    await settle();
    act(() => {
      result.current.deleteNotification('n2');
    });
    await settle();
    const data = cacheOf(client);
    expect(data.items.map(n => n.id)).toEqual(['n1', 'n3']);
    expect(data.unreadCount).toBe(2);
    const del = fetchMock.mock.calls.find(([, opts]: any) => opts?.method === 'DELETE');
    expect(JSON.parse(del![1].body)).toEqual({ notificationId: 'n2' });
  });

  it('404 ao eliminar conta como eliminado, sem aviso', async () => {
    setupFetch();
    const { client, result } = setup();
    await settle();
    serverItems = [makeNotification('n2', true)];
    act(() => {
      result.current.deleteNotification('n1');
    });
    await settle();
    const data = cacheOf(client);
    expect(data.items.map(n => n.id)).toEqual(['n2']);
    expect(data.unreadCount).toBe(0);
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('sem rede ao eliminar repõe o item no lugar e avisa', async () => {
    setupFetch((url, opts) =>
      opts?.method === 'DELETE' ? Promise.reject(new TypeError('Failed to fetch')) : serverHandler(url, opts),
    );
    const { client, result } = setup([makeNotification('n1'), makeNotification('n2'), makeNotification('n3', true)]);
    await settle();
    act(() => {
      result.current.deleteNotification('n2');
    });
    await settle();
    const data = cacheOf(client);
    expect(data.items.map(n => n.id)).toEqual(['n1', 'n2', 'n3']);
    expect(data.unreadCount).toBe(2);
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:delete:notification:n2');
  });

  it('500 ao marcar como lida reverte e avisa com Tentar de novo', async () => {
    setupFetch((url, opts) =>
      opts?.method === 'PATCH' ? jsonResponse({ error: 'no' }, false, 500) : serverHandler(url, opts),
    );
    const { client, result } = setup();
    await settle();
    act(() => {
      result.current.markAsRead('n1');
    });
    await settle();
    const data = cacheOf(client);
    expect(data.unreadCount).toBe(1);
    expect(data.items.find(n => n.id === 'n1')!.read).toBe(false);
    expect(toastMock).toHaveBeenCalledTimes(1);
    const [content, options] = toastMock.mock.calls[0];
    expect(options.toastId).toBe('action:read:notification:n1');
    expect(options.autoClose).toBe(false);
    expect(typeof content.props.onRetry).toBe('function');
  });

  it('a resposta que nunca chega reverte e a repetição funciona', async () => {
    jest.useFakeTimers();
    try {
      const gate = deferred<any>();
      let patches = 0;
      setupFetch((url, opts) => {
        if (opts?.method === 'PATCH') {
          patches += 1;
          if (patches === 1) return gate.promise.then(() => serverHandler(url, opts));
          return serverHandler(url, opts);
        }
        return serverHandler(url, opts);
      });
      const { client, result } = setup();
      await settle();
      act(() => {
        result.current.markAsRead('n1');
      });
      await settle();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(ACTION_TIMEOUT_MS);
      });
      expect(cacheOf(client).unreadCount).toBe(1);
      expect(toastMock).toHaveBeenCalledTimes(1);
      const content = toastMock.mock.calls[0][0];
      act(() => {
        content.props.onRetry();
      });
      await settle();
      expect(cacheOf(client).unreadCount).toBe(0);
      expect(toastMock.dismiss).toHaveBeenCalledWith('action:read:notification:n1');
      gate.resolve(undefined);
      await settle();
    } finally {
      jest.useRealTimers();
    }
  });

  it('a falha de uma notificação não desfaz a outra', async () => {
    setupFetch((url, opts) =>
      opts?.method === 'PATCH' ? jsonResponse({ error: 'no' }, false, 500) : serverHandler(url, opts),
    );
    const { client, result } = setup([makeNotification('n1'), makeNotification('n2'), makeNotification('n3', true)]);
    await settle();
    act(() => {
      result.current.markAsRead('n1');
      result.current.deleteNotification('n2');
    });
    await settle();
    const data = cacheOf(client);
    expect(data.items.map(n => n.id)).toEqual(['n1', 'n3']);
    expect(data.items.find(n => n.id === 'n1')!.read).toBe(false);
    expect(data.unreadCount).toBe(1);
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:read:notification:n1');
  });

  it('cinco toques seguidos na mesma notificação enviam um PATCH só', async () => {
    const gate = deferred<any>();
    let patches = 0;
    setupFetch((url, opts) => {
      if (opts?.method === 'PATCH') {
        patches += 1;
        if (patches === 1) return gate.promise.then(() => serverHandler(url, opts));
        return serverHandler(url, opts);
      }
      return serverHandler(url, opts);
    });
    const { client, result } = setup();
    await settle();
    act(() => {
      for (let i = 0; i < 5; i++) result.current.markAsRead('n1');
    });
    await settle();
    expect(patches).toBe(1);
    expect(cacheOf(client).unreadCount).toBe(0);
    gate.resolve(undefined);
    await settle();
    expect(cacheOf(client).unreadCount).toBe(0);
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('o polling não repõe o estado antigo quando uma leitura de fundo estava em curso', async () => {
    jest.useFakeTimers();
    try {
      const readGate = deferred<any>();
      const patchGate = deferred<any>();
      let gets = 0;
      setupFetch((url, opts) => {
        const method = opts?.method ?? 'GET';
        if (method === 'GET') {
          gets += 1;
          if (gets === 1) return serverHandler(url, opts);
          if (gets === 2) return readGate.promise;
          return serverHandler(url, opts);
        }
        if (method === 'PATCH') return patchGate.promise.then(() => serverHandler(url, opts));
        return serverHandler(url, opts);
      });
      const { client, result } = setup();
      await settle();
      expect(gets).toBe(1);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(30000);
      });
      expect(gets).toBe(2);
      act(() => {
        result.current.markAsRead('n1');
      });
      await settle();
      expect(cacheOf(client).unreadCount).toBe(0);
      const stale = jsonResponse({ data: [makeNotification('n1'), makeNotification('n2', true)], unreadCount: 1 });
      act(() => {
        readGate.resolve(stale);
      });
      await settle();
      expect(cacheOf(client).unreadCount).toBe(0);
      expect(cacheOf(client).items.find(n => n.id === 'n1')!.read).toBe(true);
      act(() => {
        patchGate.resolve(undefined);
      });
      await settle();
      expect(cacheOf(client).unreadCount).toBe(0);
      expect(cacheOf(client).items.find(n => n.id === 'n1')!.read).toBe(true);
      expect(toastMock).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('useNotifications polling', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers();
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    serverItems = [];
    fetchMock = setupFetch();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const flush = async (ms: number) => {
    await act(async () => {
      let left = ms;
      do {
        const step = Math.min(left, 1000);
        jest.advanceTimersByTime(step);
        left -= step;
        for (let i = 0; i < 5; i++) await Promise.resolve();
      } while (left > 0);
    });
  };

  const renderPolling = (options = {}) => {
    const client = createTestClient();
    const { result } = renderHook(() => useNotifications(options), { wrapper: withClient(client) });
    return { client, result };
  };

  it('não faz polling com polling=false', async () => {
    renderPolling({ polling: false });
    await flush(0);
    await flush(600000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('com a aba oculta não faz pedidos', async () => {
    renderPolling();
    await flush(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    setHidden(true);
    await flush(600000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('volta a pedir ao ficar visível', async () => {
    renderPolling();
    await flush(0);
    setHidden(true);
    await flush(60000);
    setHidden(false);
    await flush(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('back-off: sem novidades os pedidos espaçam-se', async () => {
    renderPolling();
    await flush(0);
    await flush(30000);
    await flush(60000);
    await flush(120000);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    await flush(120000);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('10 min de aba aberta sem novidades: ≤6 pedidos (antes 21)', async () => {
    renderPolling();
    await flush(0);
    await flush(600000);
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(6);
  });
});

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}
