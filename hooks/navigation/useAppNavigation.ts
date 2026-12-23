'use client';

import { useCallback, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useMarkPending } from '@/contexts/NavigationContext';

interface NavigateOptions {
  replace?: boolean;
}

export default function useAppNavigation() {
  const router = useRouter();
  const markPending = useMarkPending();
  const [isPending, startNavigation] = useTransition();

  const navigate = useCallback(
    (href: string, { replace = false }: NavigateOptions = {}) => {
      startNavigation(() => {
        markPending(href);
        if (replace) router.replace(href);
        else router.push(href);
      });
    },
    [markPending, router],
  );

  return { navigate, isPending };
}
