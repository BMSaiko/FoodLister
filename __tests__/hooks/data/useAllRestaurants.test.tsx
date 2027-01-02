import { act, renderHook, waitFor } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import { useAllRestaurants } from '@/hooks/data/useAllRestaurants';
import { queryKeys } from '@/libs/query/keys';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

const named = (ids: string[], name = 'Old') => ids.map(id => ({ id, name }));
const idsOf = (items: { id: string }[]) => items.map(item => item.id);

let client: QueryClient;
let restaurants: { id: string; name: string }[];
let failing: boolean;

const mount = () => renderHook(() => useAllRestaurants(), { wrapper: withClient(client) });

describe('useAllRestaurants', () => {
  beforeEach(() => {
    client = createTestClient();
    restaurants = named(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    failing = false;
    global.fetch = jest.fn(async () => ({
      ok: !failing, status: failing ? 500 : 200, json: async () => ({ restaurants }),
    })) as unknown as typeof fetch;
  });

  it('comes back in the same order, in the first render and with no request', async () => {
    const first = mount();
    await waitFor(() => expect(first.result.current.restaurants).toHaveLength(8));
    const order = idsOf(first.result.current.restaurants);
    first.unmount();

    const second = mount();
    expect(second.result.current.loading).toBe(false);
    expect(idsOf(second.result.current.restaurants)).toEqual(order);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('refreshes the data without moving what is already on the map', async () => {
    const { result } = mount();
    await waitFor(() => expect(result.current.restaurants).toHaveLength(8));
    const order = idsOf(result.current.restaurants);

    restaurants = named(['z', 'h', 'g', 'f', 'e', 'd', 'c', 'b'], 'New');
    await act(() => client.invalidateQueries({ queryKey: queryKeys.public('restaurants-map') }));
    await waitFor(() => expect(result.current.restaurants[0].name).toBe('New'));
    expect(idsOf(result.current.restaurants)).toEqual([...order.filter(id => id !== 'a'), 'z']);
  });

  it('reports a failure and recovers on retry', async () => {
    failing = true;
    const { result } = mount();
    await waitFor(() => expect(result.current.error).toBe('HTTP 500'));

    failing = false;
    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.restaurants).toHaveLength(8));
    expect(result.current.error).toBeNull();
  });
});
