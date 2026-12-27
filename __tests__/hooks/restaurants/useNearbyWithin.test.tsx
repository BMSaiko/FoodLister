import { act, renderHook } from '@testing-library/react';
import { useNearbyWithin } from '@/hooks/restaurants/useNearbyView';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'user-a' }));
jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const restaurants = [
  { id: 'far', latitude: 41.3, longitude: -8.6 },
  { id: 'unknown', latitude: null, longitude: null },
  { id: 'close', latitude: 41.16, longitude: -8.6 },
  { id: 'closest', latitude: 41.151, longitude: -8.6 },
];

it('sorts by distance, keeps the view on return and never writes the position to the address', () => {
  const locate = jest.fn((done) => done({ coords: { latitude: 41.15, longitude: -8.6 } }));
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: locate } });
  window.history.replaceState(null, '', '/lists/1');
  const wrapper = withClient(createTestClient());
  const first = renderHook(() => useNearbyWithin(restaurants), { wrapper });
  expect(first.result.current.matches).toBeNull();

  act(() => first.result.current.toggle());
  first.rerender();
  expect(first.result.current.matches?.map(({ id }) => id)).toEqual(['closest', 'close']);
  act(() => first.result.current.changeRadius(25));
  first.rerender();
  expect(first.result.current.matches?.map(({ id }) => id)).toEqual(['closest', 'close', 'far']);
  expect(window.location.search).toBe('?near=1&radius=25');
  first.unmount();

  const back = renderHook(() => useNearbyWithin(restaurants), { wrapper });
  expect(back.result.current.matches).toHaveLength(3);
  expect(locate).toHaveBeenCalledTimes(1);
});

it('a shared link shows the whole list until the user asks for the position', () => {
  const locate = jest.fn();
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: locate } });
  window.history.replaceState(null, '', '/lists/1?near=1');
  const { result } = renderHook(() => useNearbyWithin(restaurants), { wrapper: withClient(createTestClient()) });
  expect(result.current.matches).toBeNull();
  expect(locate).not.toHaveBeenCalled();
  act(() => result.current.toggle());
  expect(locate).toHaveBeenCalledTimes(1);
  expect(window.location.search).toBe('?near=1');
});
