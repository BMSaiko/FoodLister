'use client';

import React, {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useMemo,
  useOptimistic,
  type MouseEvent,
  type ReactNode,
} from 'react';

interface NavigationContextValue {
  pendingPath: string | null;
  markPending: (href: string) => void;
}

const NavigationContext = createContext<NavigationContextValue>({
  pendingPath: null,
  markPending: () => undefined,
});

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

  const value = useMemo(() => ({ pendingPath, markPending }), [pendingPath, markPending]);

  return (
    <NavigationContext.Provider value={value}>
      <div className="contents" onClick={trackLinkNavigation}>
        {children}
      </div>
    </NavigationContext.Provider>
  );
}

export const useNavigation = () => useContext(NavigationContext);
