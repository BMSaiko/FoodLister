import { act, renderHook } from '@testing-library/react';
import { useSmartBackNavigation } from '@/hooks/navigation/useSmartBackNavigation';
import { forgetVisits, recordVisit } from '@/utils/visitedPaths';

const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));

const setNavigationApi = (canGoBack?: boolean) => {
  const target = window as unknown as { navigation?: { canGoBack: boolean } };
  if (canGoBack === undefined) delete target.navigation;
  else target.navigation = { canGoBack };
};

const goBack = (options?: Parameters<typeof useSmartBackNavigation>[0]) => {
  const { result } = renderHook(() => useSmartBackNavigation(options));
  act(() => result.current.navigateBack());
};

beforeEach(() => {
  jest.clearAllMocks();
  forgetVisits();
  setNavigationApi();
  window.history.replaceState(null, '', '/meals/m1');
});
afterAll(() => setNavigationApi());

describe('useSmartBackNavigation', () => {
  it('goes back when the browser has an earlier page of the app', () => {
    setNavigationApi(true);
    goBack({ fallbackRoute: '/meals' });
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('opens the fallback on a page opened directly', () => {
    setNavigationApi(false);
    recordVisit('/meals');
    recordVisit('/meals/m1');
    goBack({ fallbackRoute: '/meals' });
    expect(mockRouter.replace).toHaveBeenCalledWith('/meals');
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it('uses the visited paths where the browser cannot tell', () => {
    recordVisit('/meals/m1');
    recordVisit('/meals/m1');
    goBack({ fallbackRoute: '/meals' });
    expect(mockRouter.replace).toHaveBeenCalledWith('/meals');

    recordVisit('/lists');
    goBack({ fallbackRoute: '/meals' });
    expect(mockRouter.back).toHaveBeenCalledTimes(1);

    recordVisit('/meals/m1');
    goBack({ fallbackRoute: '/meals' });
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledTimes(2);
  });

  it('honours the source only for a signed-in reader', () => {
    window.history.replaceState(null, '', '/restaurants/r1?source=lists');
    goBack({ userContext: 'authenticated' });
    expect(mockRouter.replace).toHaveBeenLastCalledWith('/lists');
    goBack();
    expect(mockRouter.replace).toHaveBeenLastCalledWith('/restaurants');
  });
});
