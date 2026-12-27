import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryObserver } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { ACTION_TIMEOUT_MS, useOptimisticAction, type OptimisticActionOptions } from '@/libs/query/optimistic';
import { queryKeys } from '@/libs/query/keys';
import { resetForViewer } from '@/libs/query/session';
import { HttpError } from '@/libs/query/fetcher';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), {
    isActive: jest.fn(() => false),
    update: jest.fn(),
    dismiss: jest.fn(),
  }),
}));

const toastMock = toast as unknown as jest.Mock;

interface LikeVars {
  listId: string;
  liked: boolean;
}

interface ListData {
  liked: boolean;
  count: number;
}

const listKey = (viewer: string, listId: string) => queryKeys.viewer(viewer, 'list', listId);
const scopeOf = (viewer: string) => [queryKeys.viewer(viewer, 'lists'), queryKeys.viewer(viewer, 'list')];

const deferred = <T,>() => {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

function renderLike(overrides: Partial<OptimisticActionOptions<LikeVars, void>> = {}, viewer = 'A') {
  const client = createTestClient();
  const { result, unmount } = renderHook(
    () =>
      useOptimisticAction<LikeVars, void>({
        mutationFn: () => Promise.resolve(),
        apply: (cache, { listId, liked }) => {
          cache.setQueryData(listKey(viewer, listId), current => {
            const data = current as ListData | undefined;
            if (data?.liked === liked) return data;
            return { liked, count: (data?.count ?? 0) + (liked ? 1 : -1) };
          });
        },
        revert: (cache, { listId, liked }) => {
          cache.setQueryData(listKey(viewer, listId), current => {
            const data = current as ListData | undefined;
            return { liked: !liked, count: (data?.count ?? 0) + (liked ? -1 : 1) };
          });
        },
        event: 'list',
        scope: scopeOf(viewer),
        action: 'like',
        resourceKey: ({ listId }) => `list:${listId}`,
        ...overrides,
      }),
    { wrapper: withClient(client) },
  );
  return { client, result, unmount };
}

beforeEach(() => {
  jest.clearAllMocks();
  toastMock.isActive.mockReturnValue(false);
});

describe('useOptimisticAction', () => {
  it('caps the wait at fifteen seconds', () => {
    expect(ACTION_TIMEOUT_MS).toBe(15_000);
  });

  it('reverts only the failed action while another stays optimistic', async () => {
    const pending = deferred<void>();
    const { client, result } = renderLike({
      mutationFn: ({ listId }) => (listId === 'b' ? pending.promise : Promise.resolve()),
    });
    client.setQueryData(listKey('A', 'a'), { liked: false, count: 12 });
    client.setQueryData(listKey('A', 'b'), { liked: false, count: 5 });
    await act(async () => {
      result.current.mutate({ listId: 'a', liked: true });
    });
    await act(async () => {
      result.current.mutate({ listId: 'b', liked: true });
    });
    await waitFor(() => {
      expect(client.getQueryData(listKey('A', 'a'))).toMatchObject({ liked: true, count: 13 });
    });
    await act(async () => {
      pending.reject(new HttpError(500));
    });
    expect(client.getQueryData(listKey('A', 'b'))).toMatchObject({ liked: false, count: 5 });
    expect(client.getQueryData(listKey('A', 'a'))).toMatchObject({ liked: true, count: 13 });
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:like:list:b');
  });

  it('ends on the last applied state when responses arrive out of order and invalidates once', async () => {
    const slow = deferred<void>();
    let calls = 0;
    const { client, result } = renderLike({
      mutationFn: () => {
        calls += 1;
        return calls === 1 ? slow.promise : Promise.resolve();
      },
    });
    const invalidateSpy = jest.spyOn(client, 'invalidateQueries');
    client.setQueryData(listKey('A', 'a'), { liked: false, count: 12 });
    await act(async () => {
      result.current.mutate({ listId: 'a', liked: true });
    });
    await act(async () => {
      result.current.mutate({ listId: 'a', liked: false });
    });
    await waitFor(() => {
      expect(client.getQueryData(listKey('A', 'a'))).toMatchObject({ liked: false, count: 12 });
    });
    expect(invalidateSpy).not.toHaveBeenCalled();
    await act(async () => {
      slow.resolve();
    });
    expect(client.getQueryData(listKey('A', 'a'))).toMatchObject({ liked: false, count: 12 });
    expect(invalidateSpy).toHaveBeenCalledTimes(1);
  });

  it('keeps the optimistic state when a background read was in flight', async () => {
    const { client, result, unmount } = renderLike();
    const key = listKey('A', 'a');
    client.setQueryData(key, { liked: false, count: 12 });
    const readStarted = deferred<void>();
    const resolvers: Array<(value: unknown) => void> = [];
    const queryFn = jest.fn(() => {
      readStarted.resolve();
      return new Promise(resolve => {
        resolvers.push(resolve);
      });
    });
    const stop = new QueryObserver(client, { queryKey: key, queryFn, staleTime: 0 }).subscribe(() => {});
    await act(async () => {
      await readStarted.promise;
    });
    await act(async () => {
      result.current.mutate({ listId: 'a', liked: true });
    });
    await waitFor(() => {
      expect(client.getQueryData(key)).toMatchObject({ liked: true, count: 13 });
    });
    await act(async () => {
      resolvers[0]({ liked: false, count: 12 });
    });
    expect(client.getQueryData(key)).toMatchObject({ liked: true, count: 13 });
    stop();
    unmount();
    client.clear();
  });

  it('reverts and warns when the response never arrives, and the retry works', async () => {
    jest.useFakeTimers();
    try {
      let calls = 0;
      const { client, result } = renderLike({
        mutationFn: () => {
          calls += 1;
          return calls === 1 ? new Promise(() => {}) : Promise.resolve();
        },
      });
      const key = listKey('A', 'a');
      client.setQueryData(key, { liked: false, count: 12 });
      await act(async () => {
        result.current.mutate({ listId: 'a', liked: true });
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(ACTION_TIMEOUT_MS);
      });
      expect(client.getQueryData(key)).toMatchObject({ liked: false, count: 12 });
      expect(toastMock).toHaveBeenCalledTimes(1);
      const [content, options] = toastMock.mock.calls[0];
      expect(options.toastId).toBe('action:like:list:a');
      expect(options.autoClose).toBe(false);
      act(() => {
        content.props.onRetry();
      });
      await act(async () => {});
      expect(client.getQueryData(key)).toMatchObject({ liked: true, count: 13 });
      expect(toastMock.dismiss).toHaveBeenCalledWith('action:like:list:a');
    } finally {
      jest.useRealTimers();
    }
  });

  it('discards revert and toast when the session changed mid flight', async () => {
    let rejectFn!: (reason?: unknown) => void;
    const { client, result } = renderLike({
      mutationFn: () =>
        new Promise((_resolve, reject) => {
          rejectFn = reject;
        }),
    });
    client.setQueryData(listKey('A', 'a'), { liked: false, count: 12 });
    client.setQueryData(listKey('B', 'lists'), { items: ['b1'] });
    await act(async () => {
      result.current.mutate({ listId: 'a', liked: true });
    });
    await act(async () => {
      resetForViewer(client, 'B');
    });
    await act(async () => {
      rejectFn(new HttpError(500));
    });
    expect(client.getQueryData(listKey('A', 'a'))).toBeUndefined();
    expect(toastMock).not.toHaveBeenCalled();
    expect(client.getQueryData(listKey('B', 'lists'))).toEqual({ items: ['b1'] });
  });

  it('still reverts and warns when the component unmounted mid flight', async () => {
    let rejectFn!: (reason?: unknown) => void;
    const { client, result, unmount } = renderLike({
      mutationFn: () =>
        new Promise((_resolve, reject) => {
          rejectFn = reject;
        }),
    });
    const key = listKey('A', 'a');
    client.setQueryData(key, { liked: false, count: 12 });
    await act(async () => {
      result.current.mutate({ listId: 'a', liked: true });
    });
    await act(async () => {
      unmount();
    });
    await act(async () => {
      rejectFn(new HttpError(500));
    });
    expect(client.getQueryData(key)).toMatchObject({ liked: false, count: 12 });
    expect(toastMock).toHaveBeenCalledTimes(1);
  });

  it('previews the optimistic state and cancels back to the previous one', async () => {
    const { client, result } = renderLike();
    const key = listKey('A', 'a');
    client.setQueryData(key, { liked: false, count: 12 });
    await act(async () => {
      result.current.preview({ listId: 'a', liked: true });
    });
    expect(client.getQueryData(key)).toMatchObject({ liked: true, count: 13 });
    await act(async () => {
      result.current.cancelPreview();
    });
    expect(client.getQueryData(key)).toMatchObject({ liked: false, count: 12 });
  });

  it('ignores a second preview while one is active', async () => {
    const { client, result } = renderLike();
    const key = listKey('A', 'a');
    client.setQueryData(key, { liked: false, count: 12 });
    await act(async () => {
      result.current.preview({ listId: 'a', liked: true });
    });
    await act(async () => {
      result.current.preview({ listId: 'a', liked: false });
    });
    expect(client.getQueryData(key)).toMatchObject({ liked: true, count: 13 });
    await act(async () => {
      result.current.cancelPreview();
    });
    expect(client.getQueryData(key)).toMatchObject({ liked: false, count: 12 });
  });

  it('commits a previewed action once and reverts to the pre-preview state on failure', async () => {
    let rejectFn!: (reason?: unknown) => void;
    const { client, result } = renderLike({
      mutationFn: () => new Promise((_resolve, reject) => { rejectFn = reject; }),
    });
    const key = listKey('A', 'a');
    client.setQueryData(key, { liked: false, count: 12 });
    await act(async () => {
      result.current.preview({ listId: 'a', liked: true });
    });
    await act(async () => {
      result.current.mutate({ listId: 'a', liked: true });
    });
    await waitFor(() => {
      expect(client.getQueryData(key)).toMatchObject({ liked: true, count: 13 });
    });
    await act(async () => {
      rejectFn(new HttpError(500));
    });
    expect(client.getQueryData(key)).toMatchObject({ liked: false, count: 12 });
    expect(toastMock).toHaveBeenCalledTimes(1);
  });

  it('reverts a stale preview when committing different variables', async () => {
    const { client, result } = renderLike();
    client.setQueryData(listKey('A', 'a'), { liked: false, count: 12 });
    client.setQueryData(listKey('A', 'b'), { liked: false, count: 5 });
    await act(async () => {
      result.current.preview({ listId: 'a', liked: true });
    });
    await act(async () => {
      result.current.mutate({ listId: 'b', liked: true });
    });
    await waitFor(() => {
      expect(client.getQueryData(listKey('A', 'b'))).toMatchObject({ liked: true, count: 6 });
    });
    expect(client.getQueryData(listKey('A', 'a'))).toMatchObject({ liked: false, count: 12 });
  });

  it('discards the preview revert when the session changed', async () => {
    const { client, result } = renderLike();
    const key = listKey('A', 'a');
    client.setQueryData(key, { liked: false, count: 12 });
    await act(async () => {
      result.current.preview({ listId: 'a', liked: true });
    });
    await act(async () => {
      resetForViewer(client, 'B');
    });
    await act(async () => {
      result.current.cancelPreview();
    });
    expect(client.getQueryData(key)).toBeUndefined();
  });

  it('reverts an active preview when the component unmounts', async () => {
    const { client, result, unmount } = renderLike();
    const key = listKey('A', 'a');
    client.setQueryData(key, { liked: false, count: 12 });
    await act(async () => {
      result.current.preview({ listId: 'a', liked: true });
    });
    await act(async () => {
      unmount();
    });
    expect(client.getQueryData(key)).toMatchObject({ liked: false, count: 12 });
  });

  it('reports pending while a write is in flight', async () => {
    const pending = deferred<void>();
    const { result } = renderLike({ mutationFn: () => pending.promise });
    await act(async () => {
      result.current.mutate({ listId: 'a', liked: true });
    });
    expect(result.current.isPending).toBe(true);
    await act(async () => {
      pending.resolve();
    });
    expect(result.current.isPending).toBe(false);
  });
});