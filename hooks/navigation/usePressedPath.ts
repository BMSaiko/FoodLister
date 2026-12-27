'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const CLICK_GRACE_MS = 300;

export default function usePressedPath() {
  const [pressedPath, setPressedPath] = useState<string | null>(null);
  const stopTracking = useRef<() => void>(() => undefined);

  const release = useCallback(() => {
    stopTracking.current();
    setPressedPath(null);
  }, []);

  const press = useCallback(
    (path: string) => {
      stopTracking.current();
      const listeners = new AbortController();
      const { signal } = listeners;
      let graceTimer: ReturnType<typeof setTimeout> | undefined;
      const releaseWithoutClick = () => {
        clearTimeout(graceTimer);
        graceTimer = setTimeout(release, CLICK_GRACE_MS);
      };
      window.addEventListener('pointercancel', release, { signal });
      window.addEventListener('pointerup', releaseWithoutClick, { signal });
      stopTracking.current = () => {
        clearTimeout(graceTimer);
        listeners.abort();
      };
      setPressedPath(path);
    },
    [release],
  );

  useEffect(() => () => stopTracking.current(), []);

  return { pressedPath, press, release };
}
