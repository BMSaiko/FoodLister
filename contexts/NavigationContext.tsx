'use client';

import React, {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useOptimistic,
  useRef,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { usePathname } from 'next/navigation';
import usePressedPath from '@/hooks/navigation/usePressedPath';
import { recordVisit } from '@/utils/visitedPaths';

const PendingPathContext = createContext<string | null>(null);
const PendingPathRefContext = createContext<RefObject<string | null>>({ current: null });
const MarkPendingContext = createContext<(href: string) => void>(() => undefined);
const PressedPathContext = createContext<string | null>(null);
const PressPathContext = createContext<(path: string) => void>(() => undefined);

function clickedLink(event: MouseEvent): HTMLAnchorElement | null {
  if (!event.defaultPrevented || !(event.target instanceof Element)) return null;
  const control = event.target.closest('a[href], button');
  return control instanceof HTMLAnchorElement ? control : null;
}

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [pendingPath, setPendingPath] = useOptimistic<string | null>(null);
  const pendingPathRef = useRef<string | null>(null);
  const { pressedPath, press, release } = usePressedPath();
  const pathname = usePathname();

  useEffect(() => {
    if (pathname) recordVisit(pathname);
  }, [pathname]);

  useLayoutEffect(() => {
    pendingPathRef.current = pendingPath;
  }, [pendingPath]);

  const markPending = useCallback(
    (href: string) => setPendingPath(new URL(href, window.location.href).pathname),
    [setPendingPath],
  );

  const trackLinkNavigation = useCallback(
    (event: MouseEvent) => {
      release();
      const link = clickedLink(event);
      if (!link || link.origin !== window.location.origin || link.pathname === window.location.pathname) return;
      startTransition(() => markPending(link.href));
    },
    [markPending, release],
  );

  return (
    <MarkPendingContext.Provider value={markPending}>
      <PendingPathRefContext.Provider value={pendingPathRef}>
        <PendingPathContext.Provider value={pendingPath}>
          <PressPathContext.Provider value={press}>
            <PressedPathContext.Provider value={pressedPath}>
              <div className="contents" onClick={trackLinkNavigation}>
                {children}
              </div>
            </PressedPathContext.Provider>
          </PressPathContext.Provider>
        </PendingPathContext.Provider>
      </PendingPathRefContext.Provider>
    </MarkPendingContext.Provider>
  );
}

export const usePendingPath = () => useContext(PendingPathContext);
export const usePendingPathRef = () => useContext(PendingPathRefContext);
export const useMarkPending = () => useContext(MarkPendingContext);
export const usePressedTab = () => useContext(PressedPathContext);
export const usePressTab = () => useContext(PressPathContext);
