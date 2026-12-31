'use client';

import { useEffect } from 'react';
import { setWaitingWorker } from '@/libs/pwa/updateStore';

const UPDATE_INTERVAL_MS = 60 * 60 * 1000;

export default function ServiceWorkerManager({ disabled }: { disabled: boolean }) {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const container = navigator.serviceWorker;

    if (disabled) {
      container
        .getRegistrations()
        .then(registrations => Promise.all(registrations.map(registration => registration.unregister())))
        .then(() => caches.keys())
        .then(names => Promise.all(names.map(name => caches.delete(name))))
        .catch(() => {});
      return;
    }

    let registration: ServiceWorkerRegistration | null = null;
    let checkedAt = Date.now();

    const watch = (current: ServiceWorkerRegistration) => {
      if (current.waiting && container.controller) setWaitingWorker(current.waiting);
      current.addEventListener('updatefound', () => {
        const installing = current.installing;
        installing?.addEventListener('statechange', () => {
          if (installing.state === 'installed' && container.controller) setWaitingWorker(current.waiting);
        });
      });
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
