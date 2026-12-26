import React from 'react';
import { fireEvent, render as renderPage, screen, waitFor } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import ListDetails from '@/app/lists/[id]/page';
import { createTestClient, withClient } from '../helpers/queryWrapper';

jest.mock('next/navigation', () => ({
  useParams: () => ({ id: 'l1' }),
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('next/dynamic', () => () => () => null);
jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), {
    success: jest.fn(),
    error: jest.fn(),
    isActive: jest.fn(() => false),
    update: jest.fn(),
    dismiss: jest.fn(),
  }),
}));
jest.mock('@/hooks/usePageTitle', () => ({ usePageTitle: () => undefined }));
jest.mock('@/hooks/utilities/useShare', () => ({ useShare: () => ({ share: jest.fn() }) }));
jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'u1' }));
jest.mock('@/hooks/auth/useAuthUser', () => ({ useAuthUser: () => ({ user: { id: 'u1' } }) }));
jest.mock('@/hooks/restaurants/useNearbyView', () => ({ useNearbyWithin: () => ({ matches: null }) }));
jest.mock('@/components/ui/RestaurantRoulette', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ui/Nearby/NearbyBar', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ui/Filters/RestaurantFilters', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ui/common/ReportButton', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ui/lists/ListActivityFeed', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ui/lists/ListCollaborators', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ui/lists/ListComments', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ui/lists/ListSidePanel', () => ({
  __esModule: true,
  default: ({ list, likeSlot }: any) => <header><h1>{list.name}</h1>{likeSlot}</header>,
}));
jest.mock('@/components/ui/lists/ListRestaurantView', () => ({
  __esModule: true,
  default: ({ restaurants, onRemove }: any) => restaurants.map((restaurant: any) => (
    <button key={restaurant.id} onClick={() => onRemove(restaurant.id)}>{restaurant.name}</button>
  )),
}));

const list = {
  id: 'l1',
  name: 'Porto',
  userRole: 'owner',
  restaurants: [{ id: 'r1', name: 'Tasca' }, { id: 'r2', name: 'Adega' }],
};

let client: QueryClient;
let status: number;
const render = () => renderPage(<ListDetails />, { wrapper: withClient(client) });

describe('ListDetails', () => {
  beforeEach(() => {
    client = createTestClient();
    status = 200;
    global.fetch = jest.fn(async (url: string, options?: RequestInit) => {
      if (options?.method === 'DELETE') return { ok: true, status: 200, json: async () => ({}) };
      if (url.includes('/like')) return { ok: true, status: 200, json: async () => ({ count: 7, liked: true }) };
      return { ok: status === 200, status, json: async () => ({ list }) };
    }) as unknown as typeof fetch;
  });

  it('is complete on the first render when coming back', async () => {
    const first = render();
    await screen.findByText('Tasca');
    await screen.findByText('7');
    first.unmount();
    const calls = (global.fetch as jest.Mock).mock.calls.length;
    const { container } = render();
    expect(screen.getByText('Porto')).toBeTruthy();
    expect(screen.getByText('Tasca')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
    expect(container.querySelector('.animate-pulse')).toBeNull();
    expect((global.fetch as jest.Mock).mock.calls.length).toBe(calls);
  });

  it('drops a removed restaurant even when the refresh fails', async () => {
    jest.spyOn(window, 'confirm').mockReturnValue(true);
    render();
    const card = await screen.findByText('Tasca');
    status = 500;
    fireEvent.click(card);
    await waitFor(() => expect(screen.queryByText('Tasca')).toBeNull());
    expect(screen.getByText('Adega')).toBeTruthy();
  });

  it('says the list was not found when access is refused', async () => {
    status = 404;
    render();
    expect(await screen.findByText('Lista não encontrada')).toBeTruthy();
  });
});
