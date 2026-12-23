import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import UserRestaurantsSection from '@/components/ui/profile/sections/restaurants/UserRestaurantsSection';

const mockNavigate = jest.fn();
const mockGet = jest.fn();
jest.mock('@/hooks/navigation/useAppNavigation', () => ({ __esModule: true, default: () => ({ navigate: mockNavigate }) }));
jest.mock('@/hooks/auth/useApiClient', () => ({ useApiClient: () => ({ get: mockGet, del: jest.fn() }) }));
jest.mock('@/hooks/utilities/useShare', () => ({ useShare: () => ({ share: jest.fn() }) }));
jest.mock('@/components/ui/profile/sections/restaurants/RestaurantCard', () => ({
  __esModule: true,
  default: ({ onEdit }: { onEdit: () => void }) => <button onClick={onEdit}>edit</button>,
}));

const base = { userId: 'u1', initialTotal: 1, isOwnProfile: true };

describe('profile restaurant actions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.history.pushState({}, '', '/users/u1?tab=restaurants');
  });

  it('edits through the router', async () => {
    mockGet.mockResolvedValue({ ok: true, json: async () => ({ data: [{ id: 'r1', name: 'Tasca' }], total: 1 }) });
    render(<UserRestaurantsSection {...base} initialRestaurants={[{ id: 'r1', name: 'Tasca' } as never]} />);
    fireEvent.click(await screen.findByRole('button', { name: 'edit' }));
    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/r1/edit?source=profile&userId=u1&tab=restaurants&restaurantId=r1');
  });

  it('retries by asking for the data again', async () => {
    mockGet.mockRejectedValue(new Error('offline'));
    render(<UserRestaurantsSection {...base} initialTotal={0} initialRestaurants={[]} error="offline" />);
    const retry = await screen.findByRole('button', { name: 'Tentar Novamente' });
    const calls = mockGet.mock.calls.length;
    fireEvent.click(retry);
    await waitFor(() => expect(mockGet.mock.calls.length).toBeGreaterThan(calls));
  });
});
