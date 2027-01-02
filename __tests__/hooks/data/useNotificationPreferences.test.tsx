import { act, renderHook, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import { useNotificationPreferences, type NotificationPreferences } from '@/hooks/data/useNotificationPreferences';
import { queryKeys } from '@/libs/query/keys';
import { ACTION_TIMEOUT_MS } from '@/libs/query/optimistic';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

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
const KEY = queryKeys.viewer('u1', 'notifications', 'preferences');

const serverPrefs: NotificationPreferences = {
  email_notifications: true,
  push_notifications: false,
  meal_invitations: true,
  collaborator_updates: true,
  list_activity: true,
  system_updates: true,
  weekly_digest: false,
};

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

let serverState: NotificationPreferences;

function setupFetch(handler?: (url: string, opts: any) => any) {
  serverState = { ...serverPrefs };
  const respond = handler ?? ((url: string, opts: any) => {
    const method = opts?.method ?? 'GET';
    if (method === 'PUT') {
      serverState = { ...serverState, ...JSON.parse(opts.body) };
    }
    return jsonResponse({ data: serverState });
  });
  const fetchMock = jest.fn((url: string, opts: any = {}) => {
    const method = opts?.method ?? 'GET';
    if (method === 'GET') return Promise.resolve(respond(url, opts));
    const signal: AbortSignal | undefined = opts?.signal;
    if (signal?.aborted) return Promise.reject(new Error('Aborted'));
    return new Promise<any>((resolve, reject) => {
      signal?.addEventListener('abort', () => reject(new Error('Aborted')), { once: true });
      Promise.resolve(respond(url, opts)).then(resolve, reject);
    });
  });
  (global as any).fetch = fetchMock;
  return fetchMock;
}

function setup() {
  const client = createTestClient();
  const { result } = renderHook(() => useNotificationPreferences(), { wrapper: withClient(client) });
  return { client, result };
}

async function settle() {
  await act(async () => {
    for (let i = 0; i < 50; i++) await Promise.resolve();
  });
}

const prefsOf = (client: ReturnType<typeof createTestClient>) => client.getQueryData<NotificationPreferences>(KEY)!;

beforeEach(() => {
  jest.clearAllMocks();
  toastMock.isActive.mockReturnValue(false);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('useNotificationPreferences', () => {
  it('carrega do servidor mesclando com os defaults', async () => {
    setupFetch(() => jsonResponse({ data: { push_notifications: true } }));
    const { result } = setup();
    await waitFor(() => expect(result.current.preferences.push_notifications).toBe(true));
    expect(result.current.preferences).toMatchObject({
      email_notifications: true,
      weekly_digest: false,
    });
  });

  it('toggle aplica no instante do toque, envia o objeto completo e não avisa', async () => {
    const fetchMock = setupFetch();
    const { client, result } = setup();
    await settle();
    expect(result.current.preferences.push_notifications).toBe(false);
    act(() => {
      void result.current.togglePreference('push_notifications');
    });
    await settle();
    expect(prefsOf(client)).toMatchObject({ push_notifications: true });
    await waitFor(() => expect(result.current.preferences.push_notifications).toBe(true));
    const put = fetchMock.mock.calls.find(([, opts]: any) => opts?.method === 'PUT');
    expect(put).toBeDefined();
    expect(JSON.parse(put![1].body)).toEqual({ ...serverPrefs, push_notifications: true });
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('500 no toggle reverte só esse campo e avisa', async () => {
    let puts = 0;
    setupFetch((url, opts) => {
      if (opts?.method === 'PUT') {
        puts += 1;
        if (puts === 1) {
          serverState = { ...serverState, ...JSON.parse(opts.body) };
          return jsonResponse({ data: serverState });
        }
        return jsonResponse({ error: 'no' }, false, 500);
      }
      return jsonResponse({ data: serverState });
    });
    const { client, result } = setup();
    await settle();
    act(() => {
      void result.current.togglePreference('push_notifications');
    });
    await settle();
    act(() => {
      void result.current.togglePreference('email_notifications');
    });
    await settle();
    const data = prefsOf(client);
    expect(data.push_notifications).toBe(true);
    expect(data.email_notifications).toBe(true);
    expect(toastMock).toHaveBeenCalledTimes(1);
    const [content, options] = toastMock.mock.calls[0];
    expect(options.toastId).toBe('action:preferences:preferences:email_notifications');
    expect(options.autoClose).toBe(false);
    expect(typeof content.props.onRetry).toBe('function');
  });

  it('dois toques rápidos no mesmo campo acabam no estado do último toque', async () => {
    const gate = deferred<any>();
    let puts = 0;
    setupFetch((url, opts) => {
      if (opts?.method === 'PUT') {
        puts += 1;
        const apply = () => {
          serverState = { ...serverState, ...JSON.parse(opts.body) };
          return jsonResponse({ data: serverState });
        };
        if (puts === 1) return gate.promise.then(apply);
        return apply();
      }
      return jsonResponse({ data: serverState });
    });
    const { client, result } = setup();
    await settle();
    act(() => {
      void result.current.togglePreference('push_notifications');
    });
    await settle();
    act(() => {
      void result.current.togglePreference('push_notifications');
    });
    await settle();
    expect(prefsOf(client)).toMatchObject({ push_notifications: false });
    gate.resolve(undefined);
    await settle();
    expect(puts).toBe(2);
    expect(prefsOf(client)).toMatchObject({ push_notifications: false });
    expect(serverState.push_notifications).toBe(false);
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('a resposta que nunca chega reverte e a repetição funciona', async () => {
    jest.useFakeTimers();
    try {
      const gate = deferred<any>();
      let puts = 0;
      setupFetch((url, opts) => {
        if (opts?.method === 'PUT') {
          puts += 1;
          const apply = () => {
            serverState = { ...serverState, ...JSON.parse(opts.body) };
            return jsonResponse({ data: serverState });
          };
          if (puts === 1) return gate.promise.then(apply);
          return apply();
        }
        return jsonResponse({ data: serverState });
      });
      const { client, result } = setup();
      await settle();
      act(() => {
        void result.current.togglePreference('push_notifications');
      });
      await settle();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(ACTION_TIMEOUT_MS);
      });
      expect(prefsOf(client)).toMatchObject({ push_notifications: false });
      expect(toastMock).toHaveBeenCalledTimes(1);
      const content = toastMock.mock.calls[0][0];
      act(() => {
        content.props.onRetry();
      });
      await settle();
      expect(prefsOf(client)).toMatchObject({ push_notifications: true });
      expect(toastMock.dismiss).toHaveBeenCalledWith('action:preferences:preferences:push_notifications');
      gate.resolve(undefined);
      await settle();
    } finally {
      jest.useRealTimers();
    }
  });

  it('savePreferences envia o objeto completo e devolve true', async () => {
    const fetchMock = setupFetch();
    const { client, result } = setup();
    await settle();
    let ok = false;
    await act(async () => {
      ok = await result.current.savePreferences({ weekly_digest: true });
    });
    await settle();
    expect(ok).toBe(true);
    const put = fetchMock.mock.calls.find(([, opts]: any) => opts?.method === 'PUT');
    expect(JSON.parse(put![1].body)).toEqual({ ...serverPrefs, weekly_digest: true });
    expect(prefsOf(client)).toMatchObject({ weekly_digest: true });
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('savePreferences com 500 devolve false, reverte e avisa', async () => {
    setupFetch((url, opts) =>
      opts?.method === 'PUT' ? jsonResponse({ error: 'no' }, false, 500) : jsonResponse({ data: serverState }),
    );
    const { client, result } = setup();
    await settle();
    let ok = true;
    await act(async () => {
      ok = await result.current.savePreferences({ weekly_digest: true });
    });
    await settle();
    expect(ok).toBe(false);
    expect(prefsOf(client)).toMatchObject({ weekly_digest: false });
    expect(toastMock).toHaveBeenCalledTimes(1);
  });
});
