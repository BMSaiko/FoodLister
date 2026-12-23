import { act, fireEvent, render, screen } from '@testing-library/react';
import CreateList from '@/components/pages/CreateList';
import EditList from '@/components/pages/EditList';

const mockNavigate = jest.fn();
let mockOnSuccess: (listId: string) => void;
jest.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/hooks/navigation/useAppNavigation', () => ({ __esModule: true, default: () => ({ navigate: mockNavigate }) }));
jest.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ t: (s: string) => s }) }));
jest.mock('@/hooks/auth/useAuthUser', () => ({ useAuthUser: () => ({ user: { id: 'u1' }, loading: false }) }));
jest.mock('@/hooks/forms/useListForm', () => ({
  useListForm: ({ onSuccess }: { onSuccess: (listId: string) => void }) => {
    mockOnSuccess = onSuccess;
    return {
      formData: { name: '', description: '', isPublic: true, cover_image_url: '', tags: [] },
      selectedRestaurants: [],
      loading: false,
      saving: false,
      error: null,
      setFormData: jest.fn(),
      addRestaurant: jest.fn(),
      removeRestaurant: jest.fn(),
      saveList: jest.fn(),
      getAvailableRestaurants: () => [],
    };
  },
}));

describe('list form navigation', () => {
  beforeEach(() => mockNavigate.mockClear());

  it('cancels in the client', () => {
    render(<CreateList />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(mockNavigate).toHaveBeenCalledWith('/lists');
  });

  it('opens the created list at once', () => {
    render(<CreateList />);
    act(() => mockOnSuccess('l1'));
    expect(mockNavigate).toHaveBeenCalledWith('/lists/l1', { replace: true });
  });

  it('opens the edited list at once', () => {
    render(<EditList listId="l2" />);
    act(() => mockOnSuccess('l2'));
    expect(mockNavigate).toHaveBeenCalledWith('/lists/l2', { replace: true });
  });
});
