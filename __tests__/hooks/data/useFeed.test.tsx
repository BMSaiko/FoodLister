import { act, renderHook, waitFor } from '@testing-library/react';
import { useFeed } from '@/hooks/data/useFeed';
import { createQueryClient } from '@/libs/query/client';
import { withClient } from '../../helpers/queryWrapper';

jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'viewer-1' }));

const pageOf = (url: string) => Number(new URL(url, 'http://localhost').searchParams.get('page'));

describe('useFeed', () => {
  let failing: boolean;
  let requested: number[];

  beforeEach(() => {
    failing = true;
    requested = [];
    global.fetch = jest.fn(async (url: string) => {
      const page = pageOf(url);
      requested.push(page);
      const failed = failing && page === 2;
      return {
        ok: !failed,
        status: failed ? 500 : 200,
        json: async () => (failed ? {} : { data: [{ id: `item-${page}` }], hasMore: page < 2 }),
      };
    }) as unknown as typeof fetch;
  });

  it('shows a failed page at once, keeps the items and waits for the user to retry', async () => {
    const { result } = renderHook(() => useFeed(), { wrapper: withClient(createQueryClient()) });
    await waitFor(() => expect(result.current.items).toHaveLength(1));

    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
    expect(result.current.items).toHaveLength(1);
    expect(requested).toEqual([1, 2]);

    failing = false;
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    expect(result.current.error).toBeNull();
  });
});
