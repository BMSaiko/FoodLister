import React from 'react';
import { render, waitFor, act } from '@testing-library/react';
import UserRestaurantsSection from '@/components/ui/profile/sections/restaurants/UserRestaurantsSection';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

const empty = { ok: true, status: 200, json: async () => ({ data: [], total: 0 }) };
const get = jest.fn();
jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'viewer' }));
jest.mock('@/hooks/auth/useApiClient', () => ({ useApiClient: () => ({ get }) }));
jest.mock('@/hooks/utilities/useShare', () => ({ useShare: () => ({ share: jest.fn() }) }));
jest.mock('@/utils/scrollLock', () => ({ useScrollLock: jest.fn() }));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('@/components/ui/icons/Icon', () => ({ __esModule: true, default: () => <i /> }));
jest.mock('@/components/ui/profile/sections/restaurants/RestaurantCard', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('@/components/ui/profile/sections/restaurants/RestaurantSkeletonLoader', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('@/components/ui/profile/sections/shared', () => ({ SkeletonLoader: () => <div />, EmptyState: () => <div /> }));

const base = { userId: 'u1', initialTotal: 0, isOwnProfile: true };

describe('UserRestaurantsSection tab=restaurants', () => {
  const loadAllCalls = () => get.mock.calls.filter(([url]) => String(url).includes('loadAll=true')).length;

  beforeEach(() => {
    get.mockReset();
    window.history.pushState({}, '', '/users/u1?tab=restaurants');
  });

  it('não chama loadAll enquanto o primeiro pedido está pendente', async () => {
    let answer: (value: unknown) => void = () => {};
    get.mockImplementation((url: string) => url.includes('loadAll') ? Promise.resolve(empty) : new Promise(resolve => { answer = resolve; }));
    render(<UserRestaurantsSection {...base} />, { wrapper: withClient(createTestClient()) });
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    expect(loadAllCalls()).toBe(0);
    await act(async () => { answer(empty); });
    await waitFor(() => expect(loadAllCalls()).toBe(1));
  });

  it('não repete o loadAll quando o hook termina sem dados', async () => {
    get.mockResolvedValue(empty);
    const { rerender } = render(<UserRestaurantsSection {...base} />, { wrapper: withClient(createTestClient()) });
    await waitFor(() => expect(loadAllCalls()).toBe(1));
    rerender(<UserRestaurantsSection {...base} />);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    expect(loadAllCalls()).toBe(1);
  });
});
