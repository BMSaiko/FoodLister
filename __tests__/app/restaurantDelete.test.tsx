import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import RestaurantDetails from '@/app/restaurants/[id]/page';

const mockNavigate = jest.fn();
const mockDelete = jest.fn();
const mockGet = jest.fn(async () => ({ ok: true, json: async () => ({ isAdmin: true }) }));
const mockUser = { id: 'u1' };
jest.mock('next/navigation', () => ({ usePathname: () => '/', useParams: () => ({ id: 'r1' }), useSearchParams: () => new URLSearchParams() }));
jest.mock('next/dynamic', () => ({ __esModule: true, default: () => () => null }));
jest.mock('leaflet/dist/leaflet.css', () => ({}), { virtual: true });
jest.mock('@/hooks/navigation/useAppNavigation', () => ({ __esModule: true, default: () => ({ navigate: mockNavigate }) }));
jest.mock('@/hooks/auth/useAuthUser', () => ({ useAuthUser: () => ({ user: mockUser }) }));
jest.mock('@/hooks/auth/usePublicApiClient', () => ({ usePublicApiClient: () => ({ get: mockGet }) }));
jest.mock('@/hooks/restaurants/useRestaurantDetail', () => ({
  useRestaurantDetail: () => ({
    status: 'ready', restaurant: { id: 'r1', name: 'Tasca' }, lists: [], cuisineTypes: [], reviews: [], reviewCount: 0,
    onReviewSubmitted: jest.fn(), deleteReview: jest.fn(), deleteRestaurant: mockDelete,
  }),
}));
jest.mock('@/components/ui/RestaurantDetails/HeroSection', () => ({
  __esModule: true,
  default: ({ onDelete, onEdit }: { onDelete?: () => void; onEdit?: () => void }) => (
    <>
      {onDelete && <button onClick={onDelete}>delete</button>}
      {onEdit && <button onClick={onEdit}>edit</button>}
    </>
  ),
}));
jest.mock('@/components/ui/RestaurantDetails/AddToList', () => ({ __esModule: true, default: () => null }));

describe('restaurant page actions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(window, 'confirm').mockReturnValue(true);
  });

  it('replaces the deleted restaurant with the list', async () => {
    mockDelete.mockResolvedValue(true);
    render(<RestaurantDetails />);
    fireEvent.click(await screen.findByRole('button', { name: 'delete' }));
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/restaurants', { replace: true }));
  });

  it('stays on the page when the delete fails', async () => {
    mockDelete.mockResolvedValue(false);
    render(<RestaurantDetails />);
    fireEvent.click(await screen.findByRole('button', { name: 'delete' }));
    await waitFor(() => expect(mockDelete).toHaveBeenCalled());
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('edits through the router', async () => {
    render(<RestaurantDetails />);
    fireEvent.click(await screen.findByRole('button', { name: 'edit' }));
    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/r1/edit');
  });
});
