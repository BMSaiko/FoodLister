'use client';

import { useEffect } from 'react';
import { setWaitingWorker } from '@/libs/pwa/updateStore';
import { CACHE_PREFIX, DISABLE_MESSAGE, SKIP_WAITING_MESSAGE } from '@/libs/pwa/worker-source';

const UPDATE_INTERVAL_MS = 60 * 60 * 1000;

export default function ServiceWorkerManager({ disabled }: { disabled: boolean }) {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const container = navigator.serviceWorker;

    if (disabled) {
      container
        .getRegistrations()
        .then(registrations => {
          container.controller?.postMessage({ type: DISABLE_MESSAGE });
          return Promise.all(registrations.map(registration => registration.unregister()));
        })
        .then(() => caches.keys())
        .then(names => Promise.all(names.map(name => caches.delete(name))))
        .catch(() => {});
      return;
    }

    let registration: ServiceWorkerRegistration | null = null;
    let checkedAt = Date.now();

    const offer = async (worker: ServiceWorker | null) => {
      const names = await caches.keys().catch(() => []);
      const legacy = names.filter(name => !name.startsWith(CACHE_PREFIX));
      if (!worker || !legacy.length) return setWaitingWorker(worker);
      worker.postMessage({ type: SKIP_WAITING_MESSAGE });
      await Promise.allSettled(legacy.map(name => caches.delete(name)));
    };

    const follow = (current: ServiceWorkerRegistration) => {
      const installing = current.installing;
      installing?.addEventListener('statechange', () => {
        if (installing.state === 'installed' && container.controller) void offer(current.waiting);
      });
    };

    const watch = (current: ServiceWorkerRegistration) => {
      if (current.waiting && container.controller) void offer(current.waiting);
      follow(current);
      current.addEventListener('updatefound', () => follow(current));
    };

    const register = () => {
      container
        .register('/sw.js', { updateViaCache: 'none' })
        .then(current => {
          registration = current;
          watch(current);
        })
        .catch(() => {});
    };

    const checkForUpdate = () => {
      if (document.visibilityState !== 'visible' || Date.now() - checkedAt < UPDATE_INTERVAL_MS) return;
      checkedAt = Date.now();
      registration?.update().catch(() => {});
    };

    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
    document.addEventListener('visibilitychange', checkForUpdate);

    return () => {
      window.removeEventListener('load', register);
      document.removeEventListener('visibilitychange', checkForUpdate);
    };
  }, [disabled]);

  return null;
}
