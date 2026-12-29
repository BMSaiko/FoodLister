import { renderHook, waitFor } from '@testing-library/react';
import { useHomeStats } from '@/hooks/data/useHomeStats';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

const stats = { restaurants: 63, users: 10, reviews: 20, avgRating: 4, topRestaurants: [] };

const mockResponse = (status: number, body: unknown) => {
  global.fetch = jest.fn(async () => ({
    ok: status < 400, status, json: async () => body,
  })) as unknown as typeof fetch;
};

describe('useHomeStats', () => {
  it('comes back with the numbers in the first render and no request', async () => {
    mockResponse(200, { data: stats });
    const wrapper = withClient(createTestClient());
    const first = renderHook(() => useHomeStats(), { wrapper });
    expect(first.result.current).toEqual({ home: null, status: 'loading', reload: expect.any(Function) });
    await waitFor(() => expect(first.result.current).toEqual({ home: stats, status: 'ok', reload: expect.any(Function) }));
    first.unmount();

    const second = renderHook(() => useHomeStats(), { wrapper });
    expect(second.result.current).toEqual({ home: stats, status: 'ok', reload: expect.any(Function) });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['the request fails', 500, null],
    ['the body has no data', 200, {}],
  ])('reports an error when %s', async (_, status, body) => {
    mockResponse(status, body);
    const { result } = renderHook(() => useHomeStats(), { wrapper: withClient(createTestClient()) });
    await waitFor(() => expect(result.current).toEqual({ home: null, status: 'error', reload: expect.any(Function) }));
  });
});
