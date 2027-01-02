import { render, screen } from '@testing-library/react';
import ClientLayout from '@/components/layouts/ClientLayout';

jest.mock('next/navigation', () => ({ usePathname: () => '/lists' }));
jest.mock('@/contexts/NavigationContext', () => ({
  NavigationProvider: ({ children }: { children: React.ReactNode }) => children,
  usePendingPath: () => '/lists/create',
}));
jest.mock('@/contexts', () => {
  const passthrough = ({ children }: { children: React.ReactNode }) => children;
  const language = jest.requireActual('@/contexts/LanguageContext');
  return { ...language, AuthProvider: passthrough, FiltersProvider: passthrough };
});
jest.mock('@/contexts/ModalContext', () => ({
  ModalProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/components/ui/Tooltip', () => ({
  TooltipProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/components/layouts/QueryProvider', () => ({ children }: { children: React.ReactNode }) => children);
jest.mock('@/components/ui/navigation/Navbar', () => () => null);
jest.mock('@/components/ui/GlobalSearch', () => () => null);
jest.mock('@/components/releases/ReleasePopup', () => () => null);
jest.mock('@/components/ui/RestaurantManagement/MapSelectorModal', () => () => null);
jest.mock('@/components/transitions/PageEntrance', () => ({ children }: { children: React.ReactNode }) => children);
jest.mock('@/components/pwa/ConnectionBanner', () => () => null);
jest.mock('@/components/pwa/OfflineQueueSync', () => () => null);
jest.mock('@/components/pwa/OfflineNavigationGuard', () => () => null);

describe('ClientLayout', () => {
  it('shows the navigation progress bar inside the language provider', async () => {
    render(
      <ClientLayout>
        <p>page</p>
      </ClientLayout>,
    );

    expect(await screen.findByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByText('page')).toBeInTheDocument();
  });
});
