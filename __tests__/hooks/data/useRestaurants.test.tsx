import { act, renderHook, waitFor } from '@testing-library/react';
import { useRestaurants } from '@/hooks/data/useRestaurants';
import { markRestaurantsChanged } from '@/utils/restaurantsVersion';

const page = (names: string[]) => ({
  ok: true,
  json: async () => ({ restaurants: names.map((name) => ({ id: name, name })), pagination: { total: names.length } }),
});

describe('useRestaurants refetch', () => {
  it('requests the list again and drops the deleted restaurant', async () => {
    const fetchMock = jest.fn().mockResolvedValue(page(['kept', 'deleted']));
    global.fetch = fetchMock as unknown as typeof fetch;
    window.IntersectionObserver = jest.fn(() => ({
      observe: jest.fn(),
      unobserve: jest.fn(),
      disconnect: jest.fn(),
    })) as unknown as typeof IntersectionObserver;

    const { result } = renderHook(() => useRestaurants(null));
    await waitFor(() => expect(result.current.restaurants).toHaveLength(2));

    fetchMock.mockClear();
    fetchMock.mockResolvedValue(page(['kept']));
    markRestaurantsChanged();
    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.restaurants.map((item) => item.id)).toEqual(['kept']));
    expect(fetchMock.mock.calls[0][0]).toMatch(/[?&]v=\w+/);
  });
});
