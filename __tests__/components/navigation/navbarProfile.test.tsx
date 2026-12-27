import { render, waitFor } from '@testing-library/react';
import Navbar from '@/components/ui/navigation/Navbar';

let mockPath = '/';
const mockSingle = jest.fn(async () => ({ data: { display_name: 'Ana', user_id_code: 'u1' } }));
const mockClient = { from: () => ({ select: () => ({ eq: () => ({ single: mockSingle }) }) }) };
jest.mock('next/navigation', () => ({
  usePathname: () => mockPath,
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));
jest.mock('@/contexts', () => ({
  useAuth: () => ({ user: { id: 'u1' }, loading: false, signOut: jest.fn() }),
  useFilters: () => ({}),
}));
jest.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ t: (s: string) => s }) }));
jest.mock('@/components/ui/GlobalSearch', () => ({ openGlobalSearch: jest.fn() }));
jest.mock('@/libs/supabase/client', () => ({ getClient: () => mockClient }));
jest.mock('@/hooks/data/useNotifications', () => ({ __esModule: true, default: () => ({ unreadCount: 0 }) }));
jest.mock('@/components/ui/navigation/NotificationsDropdown', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ui/navigation/LanguageCombobox', () => ({ __esModule: true, default: () => null }));
jest.mock('@/hooks/releases/useUnseenRelease', () => ({ __esModule: true, default: () => ({ release: null }) }));

it('asks for the profile once across navigations', async () => {
  const { rerender } = render(<Navbar />);
  await waitFor(() => expect(mockSingle).toHaveBeenCalledTimes(1));
  for (const path of ['/restaurants', '/map', '/lists']) {
    mockPath = path;
    rerender(<Navbar />);
  }
  await waitFor(() => expect(mockSingle).toHaveBeenCalledTimes(1));
});
