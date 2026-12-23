'use client';

import React, {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useOptimistic,
  type MouseEvent,
  type ReactNode,
} from 'react';

const PendingPathContext = createContext<string | null>(null);
const MarkPendingContext = createContext<(href: string) => void>(() => undefined);

function clickedLink(event: MouseEvent): HTMLAnchorElement | null {
  if (!event.defaultPrevented || !(event.target instanceof Element)) return null;
  const control = event.target.closest('a[href], button');
  return control instanceof HTMLAnchorElement ? control : null;
}

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [pendingPath, setPendingPath] = useOptimistic<string | null>(null);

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
      <PendingPathContext.Provider value={pendingPath}>
        <div className="contents" onClick={trackLinkNavigation}>
          {children}
        </div>
      </PendingPathContext.Provider>
    </MarkPendingContext.Provider>
  );
}

export const usePendingPath = () => useContext(PendingPathContext);
export const useMarkPending = () => useContext(MarkPendingContext);
