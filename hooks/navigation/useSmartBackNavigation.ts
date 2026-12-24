import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { canGoBackInApp } from '@/utils/visitedPaths';
import useAppNavigation from './useAppNavigation';

interface UseSmartBackNavigationOptions {
  fallbackRoute?: string;
  userContext?: 'authenticated' | 'anonymous';
}

const SOURCE_ROUTES: Record<string, string> = {
  search: '/users/search',
  lists: '/lists',
  restaurants: '/restaurants',
};

export const useSmartBackNavigation = (options: UseSmartBackNavigationOptions = {}) => {
  const router = useRouter();
  const { navigate } = useAppNavigation();
  const { fallbackRoute = '/restaurants', userContext = 'anonymous' } = options;

  const navigateBack = useCallback(() => {
    if (canGoBackInApp()) {
      router.back();
      return;
    }
    const source = new URLSearchParams(window.location.search).get('source') ?? '';
    const sourceRoute = userContext === 'authenticated' ? SOURCE_ROUTES[source] : undefined;
    navigate(sourceRoute ?? fallbackRoute, { replace: true });
  }, [router, navigate, fallbackRoute, userContext]);

  return { navigateBack };
};
