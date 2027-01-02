import { act, renderHook, waitFor } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import { useCuisineOptions } from '@/hooks/restaurants/useCuisineOptions';
import { useHeroRestaurant } from '@/hooks/restaurants/useHeroRestaurant';
import { useNearbyRestaurants } from '@/hooks/restaurants/useNearbyRestaurants';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

let viewer = 'user-a';
jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => viewer }));

const fetchMock = jest.fn();
(global as unknown as { fetch: jest.Mock }).fetch = fetchMock;
const json = (body: unknown) => ({ ok: true, json: async () => body });
const param = (url: string, name: string) => new URL(url, 'http://x').searchParams.get(name);

let client: QueryClient;
const mount = <Result,>(hook: () => Result) => renderHook(hook, { wrapper: withClient(client) });

beforeEach(() => {
  viewer = 'user-a';
  client = createTestClient();
  fetchMock.mockReset();
});

it('the hero is there on the first frame when coming back and survives a refresh', async () => {
  fetchMock.mockImplementation(async (url: string) =>
    json({ restaurants: [{ id: `r${param(url, 'page')}` }], pagination: { total: 40 } }));
  const first = mount(useHeroRestaurant);
  await waitFor(() => expect(first.result.current.hero).not.toBeNull());
  const id = first.result.current.hero?.id;
  first.unmount();
  const calls = fetchMock.mock.calls.length;
  const back = mount(useHeroRestaurant);
  expect(back.result.current.hero?.id).toBe(id);
  expect(fetchMock.mock.calls.length).toBe(calls);
  await act(async () => { await client.invalidateQueries(); });
  expect(back.result.current.hero?.id).toBe(id);
});

it('cuisines are requested once', async () => {
  fetchMock.mockResolvedValue(json({ data: [{ id: '1', name: 'Italiana', extra: true }] }));
  const first = mount(useCuisineOptions);
  await waitFor(() => expect(first.result.current).toEqual([{ id: '1', name: 'Italiana' }]));
  first.unmount();
  expect(mount(useCuisineOptions).result.current).toHaveLength(1);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

describe('nearby', () => {
  const locate = jest.fn();
  let radius = 10;
  const useNearby = () => useNearbyRestaurants({ active: true, radius });
  beforeEach(() => {
    locate.mockReset();
    radius = 10;
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: locate } });
    fetchMock.mockImplementation(async (url: string) =>
      json({ restaurants: [{ id: `within-${param(url, 'radius')}` }], meta: { count: 1 } }));
  });

  it('asks for the position only on request and remembers it for the same viewer', async () => {
    locate.mockImplementation((done) => done({ coords: { latitude: 41, longitude: -8 } }));
    const first = mount(useNearby);
    expect(locate).not.toHaveBeenCalled();
    act(() => first.result.current.requestLocation());
    await waitFor(() => expect(first.result.current.restaurants[0]?.id).toBe('within-10'));
    radius = 5;
    first.rerender();
    expect(first.result.current.loading).toBe(true);
    expect(first.result.current.restaurants[0].id).toBe('within-10');
    await waitFor(() => expect(first.result.current.restaurants[0].id).toBe('within-5'));
    first.unmount();
    expect(mount(useNearby).result.current.userLocation).toEqual({ lat: 41, lng: -8 });
    viewer = 'user-b';
    expect(mount(useNearby).result.current.userLocation).toBeNull();
  });

  it('reports a refused permission and never searches without a position', () => {
    locate.mockImplementation((_done, fail) => fail({ code: 1 }));
    const { result } = mount(useNearby);
    expect(result.current.needsLocation).toBe(true);
    act(() => result.current.requestLocation());
    expect(result.current.needsLocation).toBe(false);
    expect(result.current.locationError).toContain('recusada');
    expect(result.current.loading).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
