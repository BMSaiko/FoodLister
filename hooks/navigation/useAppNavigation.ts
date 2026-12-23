'use client';

import { startTransition, useCallback, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useMarkPending } from '@/contexts/NavigationContext';
import { afterPaint } from '@/utils/afterPaint';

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

  const navigateAfterPaint = useCallback(
    (href: string) => {
      startTransition(async () => {
        markPending(href);
        await afterPaint();
        startTransition(() => router.push(href));
      });
    },
    [markPending, router],
  );

  return { navigate, navigateAfterPaint, isPending };
}
