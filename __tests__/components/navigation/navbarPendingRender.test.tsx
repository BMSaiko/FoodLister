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

class TestPointerEvent extends MouseEvent {
  readonly isPrimary: boolean;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.isPrimary = init.isPrimary ?? false;
  }
}

beforeAll(() => {
  window.PointerEvent ??= TestPointerEvent as unknown as typeof PointerEvent;
});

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

const tab = (href: string) =>
  screen
    .getAllByRole('link')
    .find((link) => link.className.includes('bottom-tab-item') && link.getAttribute('href') === href)!;

function renderNavbar() {
  render(
    <NavigationProvider>
      <Navbar />
      <React.Suspense>
        <Destination />
      </React.Suspense>
    </NavigationProvider>,
  );
  expect(tab('/')).toHaveClass('active');
  linkRenders.length = 0;
}

function expectMarked(href: string) {
  const marked = ['/', '/restaurants', '/map', '/lists'].filter((path) => tab(path).classList.contains('active'));
  expect(marked).toEqual([href]);
}

const finger = { button: 0, isPrimary: true, pointerType: 'touch' };

it('renders only the links whose active state changed when a navigation starts', async () => {
  renderNavbar();

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'go' }));
  });

  expectMarked('/map');
  expect(new Set(linkRenders)).toEqual(new Set(['/', '/map']));
});

describe('pressing a tab', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('marks it before the click and renders only the two links that changed', () => {
    renderNavbar();
    fireEvent.pointerDown(tab('/map'), finger);
    expectMarked('/map');
    expect(linkRenders.sort()).toEqual(['/', '/map']);
  });

  it('restores the current tab when the press is cancelled', () => {
    renderNavbar();
    fireEvent.pointerDown(tab('/map'), finger);
    fireEvent.pointerCancel(tab('/map'), finger);
    expectMarked('/');
  });

  it('restores the current tab when the release produces no click', () => {
    renderNavbar();
    fireEvent.pointerDown(tab('/map'), finger);
    fireEvent.pointerUp(document.body, finger);
    expectMarked('/map');
    act(() => {
      jest.advanceTimersByTime(300);
    });
    expectMarked('/');
  });

  it('keeps the mark while the finger stays down', () => {
    renderNavbar();
    fireEvent.pointerDown(tab('/map'), finger);
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expectMarked('/map');
  });

  it('follows the latest press', () => {
    renderNavbar();
    fireEvent.pointerDown(tab('/map'), finger);
    fireEvent.pointerUp(tab('/map'), finger);
    fireEvent.pointerDown(tab('/lists'), finger);
    act(() => {
      jest.advanceTimersByTime(300);
    });
    expectMarked('/lists');
  });

  it.each([
    ['ctrl', { ctrlKey: true }],
    ['meta', { metaKey: true }],
    ['shift', { shiftKey: true }],
    ['alt', { altKey: true }],
    ['middle button', { button: 1 }],
    ['secondary touch', { isPrimary: false }],
  ])('ignores a press with %s', (_name, overrides) => {
    renderNavbar();
    fireEvent.pointerDown(tab('/map'), { ...finger, ...overrides });
    expectMarked('/');
    expect(linkRenders).toEqual([]);
  });

  it('hands the mark to the pending navigation without dropping it', async () => {
    renderNavbar();
    fireEvent.pointerDown(tab('/map'), finger);
    fireEvent.pointerUp(tab('/map'), finger);
    const changes: MutationRecord[] = [];
    const classChanges = new MutationObserver((records) => changes.push(...records));
    classChanges.observe(tab('/map'), { attributes: true, attributeFilter: ['class'] });
    classChanges.observe(tab('/'), { attributes: true, attributeFilter: ['class'] });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'go' }));
    });
    act(() => {
      jest.advanceTimersByTime(300);
    });
    expectMarked('/map');
    expect([...changes, ...classChanges.takeRecords()]).toEqual([]);
    classChanges.disconnect();
  });
});
