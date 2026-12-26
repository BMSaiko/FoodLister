import { act, renderHook } from '@testing-library/react';
import { toast } from 'react-toastify';
import { useFollow } from '@/hooks/users/useFollow';
import { queryKeys } from '@/libs/query/keys';
import { ACTION_TIMEOUT_MS } from '@/libs/query/optimistic';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'A' }));
jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), {
    isActive: jest.fn(() => false),
    update: jest.fn(),
    dismiss: jest.fn(),
  }),
}));

const toastMock = toast as unknown as jest.Mock;

const KEY = queryKeys.viewer('A', 'follow', 'p1');

const jsonResponse = (body: unknown, ok = true, status = 200) => ({
  ok,
  status,
  json: () => Promise.resolve(body),
});

let serverState = { following: false, followers: 10 };

function setupFetch() {
  serverState = { following: false, followers: 10 };
  const fetchMock = jest.fn((url: string, opts: any) => {
    if (opts?.method === 'POST') {
      const body = JSON.parse(opts.body);
      serverState = {
        followers: Math.max(0, serverState.followers + (body.following === serverState.following ? 0 : body.following ? 1 : -1)),
        following: body.following,
      };
      return Promise.resolve(jsonResponse(serverState));
    }
    return Promise.resolve(jsonResponse(serverState));
  });
  (global as any).fetch = fetchMock;
  return fetchMock;
}

function setup() {
  const client = createTestClient();
  client.setQueryData(KEY, { following: false, followers: 10 });
  const { result } = renderHook(() => useFollow('p1', true), { wrapper: withClient(client) });
  return { client, result };
}

beforeEach(() => {
  jest.clearAllMocks();
  toastMock.isActive.mockReturnValue(false);
});

describe('useFollow', () => {
  it('aplica o seguimento no instante do toque e envia o estado desejado', async () => {
    const fetchMock = setupFetch();
    const { client, result } = setup();
    await act(async () => {
      result.current.toggle(true);
    });
    expect(client.getQueryData(KEY)).toMatchObject({ following: true, followers: 11 });
    expect(result.current.following).toBe(true);
    expect(result.current.followers).toBe(11);
    const post = fetchMock.mock.calls.find(([, opts]: any) => opts?.method === 'POST');
    expect(post).toBeDefined();
    expect(JSON.parse(post![1].body)).toEqual({ following: true });
  });

  it('deixar de seguir envia following:false', async () => {
    const fetchMock = setupFetch();
    serverState = { following: true, followers: 11 };
    const client = createTestClient();
    client.setQueryData(KEY, { following: true, followers: 11 });
    const { result } = renderHook(() => useFollow('p1', true), { wrapper: withClient(client) });
    await act(async () => {
      result.current.toggle(false);
    });
    expect(client.getQueryData(KEY)).toMatchObject({ following: false, followers: 10 });
    const post = fetchMock.mock.calls.find(([, opts]: any) => opts?.method === 'POST');
    expect(JSON.parse(post![1].body)).toEqual({ following: false });
  });

  it('um 500 reverte o seguimento e avisa com Tentar de novo', async () => {
    setupFetch();
    (global as any).fetch = jest.fn((url: string, opts: any) =>
      opts?.method === 'POST'
        ? Promise.resolve(jsonResponse({ error: 'no' }, false, 500))
        : Promise.resolve(jsonResponse(serverState))
    );
    const { client, result } = setup();
    await act(async () => {
      result.current.toggle(true);
    });
    expect(client.getQueryData(KEY)).toMatchObject({ following: false, followers: 10 });
    expect(result.current.following).toBe(false);
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:follow:user:p1');
    expect(toastMock.mock.calls[0][1].autoClose).toBe(false);
  });

  it('sem rede reverte e avisa', async () => {
    setupFetch();
    (global as any).fetch = jest.fn((url: string, opts: any) =>
      opts?.method === 'POST' ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve(jsonResponse(serverState))
    );
    const { client, result } = setup();
    await act(async () => {
      result.current.toggle(true);
    });
    expect(client.getQueryData(KEY)).toMatchObject({ following: false, followers: 10 });
    expect(toastMock).toHaveBeenCalledTimes(1);
  });

  it('a resposta que nunca chega reverte e a repetição funciona', async () => {
    jest.useFakeTimers();
    try {
      let posts = 0;
      (global as any).fetch = jest.fn((url: string, opts: any) => {
        if (opts?.method === 'POST') {
          posts += 1;
          if (posts === 1) {
            return new Promise((_, reject) => {
              opts.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
            });
          }
          serverState = { following: true, followers: 11 };
          return Promise.resolve(jsonResponse(serverState));
        }
        return Promise.resolve(jsonResponse(serverState));
      });
      const { client, result } = setup();
      await act(async () => {
        result.current.toggle(true);
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(ACTION_TIMEOUT_MS);
      });
      expect(client.getQueryData(KEY)).toMatchObject({ following: false, followers: 10 });
      expect(toastMock).toHaveBeenCalledTimes(1);
      const content = toastMock.mock.calls[0][0];
      act(() => {
        content.props.onRetry();
      });
      await act(async () => {});
      expect(client.getQueryData(KEY)).toMatchObject({ following: true, followers: 11 });
      expect(toastMock.dismiss).toHaveBeenCalledWith('action:follow:user:p1');
    } finally {
      jest.useRealTimers();
    }
  });
});