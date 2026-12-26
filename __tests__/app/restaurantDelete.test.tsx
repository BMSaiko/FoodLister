import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import RestaurantDetails from '@/app/restaurants/[id]/page';

const mockNavigate = jest.fn();
const mockDeleteRestaurant = jest.fn();
const mockUser = { id: 'u1' };
const confirmMock = jest.spyOn(window, 'confirm');
jest.mock('next/navigation', () => ({ usePathname: () => '/', useParams: () => ({ id: 'r1' }), useSearchParams: () => new URLSearchParams() }));
jest.mock('next/dynamic', () => ({ __esModule: true, default: () => () => null }));
jest.mock('leaflet/dist/leaflet.css', () => ({}), { virtual: true });
jest.mock('@/hooks/navigation/useAppNavigation', () => ({ __esModule: true, default: () => ({ navigate: mockNavigate }) }));
jest.mock('@/hooks/auth/useAuthUser', () => ({ useAuthUser: () => ({ user: mockUser }) }));
jest.mock('@/hooks/auth/useMyProfile', () => ({ useMyProfile: () => ({ isAdmin: true }) }));
jest.mock('@/hooks/restaurants/useRestaurantDetail', () => ({
  useRestaurantDetail: () => ({
    status: 'ready', restaurant: { id: 'r1', name: 'Tasca' }, lists: [], cuisineTypes: [], reviews: [], reviewCount: 0,
    onReviewSubmitted: jest.fn(), deleteReview: jest.fn(),
  }),
}));
jest.mock('@/hooks/restaurants/useDeleteRestaurant', () => ({
  useDeleteRestaurant: () => ({ deleteRestaurant: mockDeleteRestaurant }),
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
    confirmMock.mockReturnValue(true);
  });

  it('deletes the restaurant and replaces the page with the list', async () => {
    render(<RestaurantDetails />);
    fireEvent.click(await screen.findByRole('button', { name: 'delete' }));
    expect(mockDeleteRestaurant).toHaveBeenCalledWith('r1');
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/restaurants', { replace: true }));
  });

  it('stays on the page when the delete is not confirmed', async () => {
    confirmMock.mockReturnValue(false);
    render(<RestaurantDetails />);
    fireEvent.click(await screen.findByRole('button', { name: 'delete' }));
    expect(mockDeleteRestaurant).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('edits through the router', async () => {
    render(<RestaurantDetails />);
    fireEvent.click(await screen.findByRole('button', { name: 'edit' }));
    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/r1/edit');
  });
});