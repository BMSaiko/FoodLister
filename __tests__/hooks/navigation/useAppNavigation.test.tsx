import { act, renderHook } from '@testing-library/react';
import useAppNavigation from '@/hooks/navigation/useAppNavigation';

const mockRouter = { push: jest.fn(), replace: jest.fn() };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));

describe('useAppNavigation', () => {
  beforeEach(() => jest.clearAllMocks());

  it('pushes by default', () => {
    const { result } = renderHook(() => useAppNavigation());
    act(() => result.current.navigate('/lists'));
    expect(mockRouter.push).toHaveBeenCalledWith('/lists');
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('replaces when asked', () => {
    const { result } = renderHook(() => useAppNavigation());
    act(() => result.current.navigate('/restaurants', { replace: true }));
    expect(mockRouter.replace).toHaveBeenCalledWith('/restaurants');
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});
