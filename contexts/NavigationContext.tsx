'use client';

import React, {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useLayoutEffect,
  useOptimistic,
  useRef,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';

const PendingPathContext = createContext<string | null>(null);
const PendingPathRefContext = createContext<RefObject<string | null>>({ current: null });
const MarkPendingContext = createContext<(href: string) => void>(() => undefined);

function clickedLink(event: MouseEvent): HTMLAnchorElement | null {
  if (!event.defaultPrevented || !(event.target instanceof Element)) return null;
  const control = event.target.closest('a[href], button');
  return control instanceof HTMLAnchorElement ? control : null;
}

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [pendingPath, setPendingPath] = useOptimistic<string | null>(null);
  const pendingPathRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    pendingPathRef.current = pendingPath;
  }, [pendingPath]);

  const markPending = useCallback(
    (href: string) => setPendingPath(new URL(href, window.location.href).pathname),
    [setPendingPath],
  );

  const trackLinkNavigation = useCallback(
    (event: MouseEvent) => {
      const link = clickedLink(event);
      if (!link || link.origin !== window.location.origin || link.pathname === window.location.pathname) return;
      startTransition(() => markPending(link.href));
    },
    [markPending],
  );

  return (
    <MarkPendingContext.Provider value={markPending}>
      <PendingPathRefContext.Provider value={pendingPathRef}>
        <PendingPathContext.Provider value={pendingPath}>
          <div className="contents" onClick={trackLinkNavigation}>
            {children}
          </div>
        </PendingPathContext.Provider>
      </PendingPathRefContext.Provider>
    </MarkPendingContext.Provider>
  );
}

export const usePendingPath = () => useContext(PendingPathContext);
export const usePendingPathRef = () => useContext(PendingPathRefContext);
export const useMarkPending = () => useContext(MarkPendingContext);
