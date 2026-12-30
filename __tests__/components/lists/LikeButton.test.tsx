import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'react-toastify';
import LikeButton from '@/components/ui/lists/LikeButton';
import { queryKeys } from '@/libs/query/keys';
import { ACTION_TIMEOUT_MS } from '@/libs/query/optimistic';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});
jest.mock('@/hooks/auth/useAuthUser', () => ({ useAuthUser: () => ({ user: { id: 'A' } }) }));
jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'A' }));
jest.mock('@/components/ui/icons/Icon', () => ({ __esModule: true, default: () => <i /> }));
jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), {
    isActive: jest.fn(() => false),
    update: jest.fn(),
    dismiss: jest.fn(),
  }),
}));

const toastMock = toast as unknown as jest.Mock;

const KEY = queryKeys.viewer('A', 'list', 'a', 'like');

const jsonResponse = (body: unknown, ok = true, status = 200) => ({
  ok,
  status,
  json: () => Promise.resolve(body),
});

let serverState = { count: 12, liked: false };

function setupFetch() {
  serverState = { count: 12, liked: false };
  const fetchMock = jest.fn((url: string, opts: any) => {
    if (opts?.method === 'POST') {
      const body = JSON.parse(opts.body);
      serverState = {
        count: Math.max(0, serverState.count + (body.liked === serverState.liked ? 0 : body.liked ? 1 : -1)),
        liked: body.liked,
      };
      return Promise.resolve(jsonResponse(serverState));
    }
    return Promise.resolve(jsonResponse(serverState));
  });
  (global as any).fetch = fetchMock;
  return fetchMock;
}

function renderButton() {
  const client = createTestClient();
  client.setQueryData(KEY, { count: 12, liked: false });
  render(<LikeButton listId="a" />, { wrapper: withClient(client) });
  return { client, button: screen.getByRole('button') };
}

beforeEach(() => {
  jest.clearAllMocks();
  toastMock.isActive.mockReturnValue(false);
});

describe('LikeButton', () => {
  it('aplica o gosto no instante do toque e envia o estado desejado', async () => {
    const fetchMock = setupFetch();
    const { client, button } = renderButton();
    await act(async () => {
      fireEvent.click(button);
    });
    expect(client.getQueryData(KEY)).toMatchObject({ liked: true, count: 13 });
    const post = fetchMock.mock.calls.find(([, opts]: any) => opts?.method === 'POST');
    expect(post).toBeDefined();
    expect(JSON.parse(post![1].body)).toEqual({ liked: true });
  });

  it('cinco toques seguidos com resposta atrasada acabam no estado do último toque', async () => {
    let resolvePost!: (value: unknown) => void;
    const fetchMock = jest.fn((url: string, opts: any) => {
      if (opts?.method === 'POST') {
        return new Promise(resolve => {
          resolvePost = resolve;
        });
      }
      return Promise.resolve(jsonResponse(serverState));
    });
    (global as any).fetch = fetchMock;
    const { client, button } = renderButton();
    for (let i = 0; i < 5; i++) {
      await act(async () => {
        fireEvent.click(button);
      });
    }
    const posts = fetchMock.mock.calls.filter(([, opts]: any) => opts?.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(JSON.parse(posts[0][1].body)).toEqual({ liked: true });
    serverState = { count: 13, liked: true };
    await act(async () => {
      resolvePost(jsonResponse(serverState));
    });
    expect(client.getQueryData(KEY)).toMatchObject({ liked: true, count: 13 });
  });

  it('um 500 reverte o coração e a contagem e avisa com Tentar de novo', async () => {
    const fetchMock = setupFetch();
    fetchMock.mockImplementation((url: string, opts: any) =>
      opts?.method === 'POST'
        ? Promise.resolve(jsonResponse({ error: 'no' }, false, 500))
        : Promise.resolve(jsonResponse(serverState))
    );
    const { client, button } = renderButton();
    await act(async () => {
      fireEvent.click(button);
    });
    expect(client.getQueryData(KEY)).toMatchObject({ liked: false, count: 12 });
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:like:list:a');
    expect(toastMock.mock.calls[0][1].autoClose).toBe(false);
  });

  it('sem rede reverte e avisa', async () => {
    setupFetch();
    (global as any).fetch = jest.fn((url: string, opts: any) =>
      opts?.method === 'POST' ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve(jsonResponse(serverState))
    );
    const { client, button } = renderButton();
    await act(async () => {
      fireEvent.click(button);
    });
    expect(client.getQueryData(KEY)).toMatchObject({ liked: false, count: 12 });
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
          serverState = { count: 13, liked: true };
          return Promise.resolve(jsonResponse(serverState));
        }
        return Promise.resolve(jsonResponse(serverState));
      });
      const { client, button } = renderButton();
      act(() => {
        fireEvent.click(button);
      });
      await act(async () => {});
      await act(async () => {
        await jest.advanceTimersByTimeAsync(ACTION_TIMEOUT_MS);
      });
      expect(client.getQueryData(KEY)).toMatchObject({ liked: false, count: 12 });
      expect(toastMock).toHaveBeenCalledTimes(1);
      const content = toastMock.mock.calls[0][0];
      act(() => {
        content.props.onRetry();
      });
      await act(async () => {});
      expect(client.getQueryData(KEY)).toMatchObject({ liked: true, count: 13 });
      expect(toastMock.dismiss).toHaveBeenCalledWith('action:like:list:a');
    } finally {
      jest.useRealTimers();
    }
  });
});