import { act, renderHook } from '@testing-library/react';
import { useSubmitGuard } from '@/hooks/forms/useSubmitGuard';

const deferred = <T,>() => {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

interface Values {
  text: string;
}

let uuid = 0;

beforeEach(() => {
  uuid = 0;
  Object.defineProperty(global.crypto, 'randomUUID', {
    value: jest.fn(() => `uuid-${++uuid}`),
    configurable: true,
    writable: true,
  });
});

describe('useSubmitGuard', () => {
  it('ignores a second submit while one is in flight', async () => {
    const pending = deferred<void>();
    const onSubmit = jest.fn(() => pending.promise);
    const { result } = renderHook(() => useSubmitGuard<Values>(onSubmit));

    await act(async () => {
      result.current.submit({ text: 'a' }, 'key-1');
      result.current.submit({ text: 'b' }, 'key-1');
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({ text: 'a' }, 'uuid-1');

    await act(async () => {
      pending.resolve();
    });
  });

  it('keeps the submissionId across retries after a failure', async () => {
    const onSubmit = jest.fn().mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useSubmitGuard<Values>(onSubmit));

    await act(async () => {
      await expect(result.current.submit({ text: 'a' }, 'key-1')).rejects.toThrow('boom');
    });
    expect(result.current.submissionId).toBe('uuid-1');

    await act(async () => {
      await result.current.submit({ text: 'a' }, 'key-1');
    });
    expect(onSubmit).toHaveBeenLastCalledWith({ text: 'a' }, 'uuid-1');
    expect(result.current.submissionId).toBeNull();
  });

  it('issues a new submissionId when the contentKey changes', async () => {
    const onSubmit = jest.fn().mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useSubmitGuard<Values>(onSubmit));

    await act(async () => {
      await expect(result.current.submit({ text: 'a' }, 'key-1')).rejects.toThrow('boom');
    });
    await act(async () => {
      await result.current.submit({ text: 'a' }, 'key-2');
    });
    expect(onSubmit).toHaveBeenNthCalledWith(1, { text: 'a' }, 'uuid-1');
    expect(onSubmit).toHaveBeenNthCalledWith(2, { text: 'a' }, 'uuid-2');
  });

  it('clears the submissionId after success so the next submit starts fresh', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useSubmitGuard<Values>(onSubmit));

    await act(async () => {
      await result.current.submit({ text: 'a' }, 'key-1');
    });
    expect(result.current.submissionId).toBeNull();

    await act(async () => {
      await result.current.submit({ text: 'a' }, 'key-1');
    });
    expect(onSubmit).toHaveBeenNthCalledWith(2, { text: 'a' }, 'uuid-2');
  });

  it('reports isSubmitting while the write is in flight', async () => {
    const pending = deferred<void>();
    const onSubmit = jest.fn(() => pending.promise);
    const { result } = renderHook(() => useSubmitGuard<Values>(onSubmit));

    await act(async () => {
      result.current.submit({ text: 'a' }, 'key-1');
    });
    expect(result.current.isSubmitting).toBe(true);

    await act(async () => {
      pending.resolve();
    });
    expect(result.current.isSubmitting).toBe(false);
  });

  it('rejects with the original error', async () => {
    const failure = new Error('original');
    const onSubmit = jest.fn().mockRejectedValue(failure);
    const { result } = renderHook(() => useSubmitGuard<Values>(onSubmit));

    await act(async () => {
      await expect(result.current.submit({ text: 'a' }, 'key-1')).rejects.toBe(failure);
    });
    expect(result.current.isSubmitting).toBe(false);
  });
});