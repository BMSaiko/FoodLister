import React, { startTransition, use } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { NavigationProvider, useMarkPending } from '@/contexts/NavigationContext';
import Navbar from '@/components/ui/navigation/Navbar';

const linkRenders: string[] = [];
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, onNavigate: _onNavigate, prefetch: _prefetch, ...props }: React.ComponentProps<'a'> & { onNavigate?: unknown; prefetch?: unknown }) => {
    linkRenders.push(href ?? '');
    return <a href={href} {...props}>{children}</a>;
  },
}));
jest.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));
jest.mock('@/contexts', () => ({
  useAuth: () => ({ user: null, loading: false, signOut: jest.fn() }),
  useFilters: () => ({}),
}));
jest.mock('@/contexts/LanguageContext', () => ({
  useLanguage: () => ({ t: (text: string) => text, language: 'pt', setLanguage: jest.fn() }),
}));
jest.mock('@/components/ui/GlobalSearch', () => ({ openGlobalSearch: jest.fn() }));
jest.mock('@/libs/supabase/client', () => ({ getClient: () => ({ from: jest.fn() }) }));
jest.mock('@/hooks/data/useNotifications', () => ({ __esModule: true, default: () => ({ unreadCount: 0 }) }));
jest.mock('@/components/ui/navigation/NotificationsDropdown', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ui/navigation/LanguageCombobox', () => ({ __esModule: true, default: () => null }));
jest.mock('@/hooks/releases/useUnseenRelease', () => ({ __esModule: true, default: () => ({ release: null }) }));

const never = new Promise<void>(() => undefined);

function Destination() {
  const markPending = useMarkPending();
  const [leaving, setLeaving] = React.useState(false);
  if (leaving) use(never);
  return (
    <button
      onClick={() =>
        startTransition(() => {
          markPending('/map');
          setLeaving(true);
        })
      }
    >
      go
    </button>
  );
}

it('renders only the links whose active state changed when a navigation starts', async () => {
  render(
    <NavigationProvider>
      <Navbar />
      <React.Suspense>
        <Destination />
      </React.Suspense>
    </NavigationProvider>,
  );
  const tab = (href: string) => screen.getAllByRole('link').find((link) => link.className.includes('bottom-tab-item') && link.getAttribute('href') === href);
  expect(tab('/')).toHaveClass('active');
  linkRenders.length = 0;

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'go' }));
  });

  expect(tab('/map')).toHaveClass('active');
  expect(tab('/')).not.toHaveClass('active');
  expect(new Set(linkRenders)).toEqual(new Set(['/', '/map']));
});
