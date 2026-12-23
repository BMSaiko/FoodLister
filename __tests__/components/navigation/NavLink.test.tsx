import { act, createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppRouterContext, type AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import NavLink from '@/components/ui/navigation/NavLink';

const mockDispatch = jest.fn();
jest.mock('next/link', () => jest.requireActual('next/dist/client/app-dir/link'));
jest.mock('next/dist/client/components/app-router-instance', () => ({
  dispatchNavigateAction: (...args: unknown[]) => mockDispatch(...args),
}));

const mockPush = jest.fn();
let mockPath = '/restaurants';
jest.mock('next/navigation', () => ({
  usePathname: () => mockPath,
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
}));

let reducedMotion = false;
const scrollTo = jest.fn();

function click(init: MouseEventInit = {}) {
  render(
    <AppRouterContext.Provider value={{} as AppRouterInstance}>
      <NavLink href="/restaurants">Restaurants</NavLink>
    </AppRouterContext.Provider>,
  );
  const link = screen.getByRole('link');
  const event = createEvent.click(link, { button: 0, ...init });
  fireEvent(link, event);
  return event;
}

describe('NavLink', () => {
  beforeEach(() => {
    mockPath = '/restaurants';
    reducedMotion = false;
    scrollTo.mockClear();
    mockDispatch.mockClear();
    mockPush.mockClear();
    window.scrollTo = scrollTo;
    window.matchMedia = jest.fn(() => ({ matches: reducedMotion })) as unknown as typeof window.matchMedia;
    window.history.replaceState(null, '', '/restaurants?city=Porto');
  });

  it('scrolls to the top and keeps the query on the current page', () => {
    expect(click().defaultPrevented).toBe(true);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    expect(window.location.search).toBe('?city=Porto');
    expect(mockDispatch).not.toHaveBeenCalled();
  });

  it('scrolls at once with reduced motion', () => {
    reducedMotion = true;
    click();
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
  });

  it('navigates from a subpage once the tap has painted', async () => {
    mockPath = '/restaurants/1';
    click();
    expect(mockPush).not.toHaveBeenCalled();
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/restaurants'));
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockDispatch).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('still navigates when the page paints no frames', async () => {
    mockPath = '/restaurants/1';
    const frames = jest.spyOn(window, 'requestAnimationFrame').mockReturnValue(0);
    click();
    await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
    frames.mockRestore();
    await act(async () => undefined);
  });

  it.each([{ ctrlKey: true }, { metaKey: true }])('leaves modified clicks to the browser: %o', (init) => {
    expect(click(init).defaultPrevented).toBe(false);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
