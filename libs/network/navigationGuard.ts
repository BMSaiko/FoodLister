import { connection } from './connection';

type Listener = () => void;

const listeners = new Set<Listener>();

export function onNavigationBlocked(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function blockOfflineNavigation(href: string): boolean {
  if (!connection.isOffline()) return false;
  const target = new URL(href, window.location.href);
  if (target.origin !== window.location.origin || target.pathname === window.location.pathname) return false;
  listeners.forEach(listener => listener());
  return true;
}

export function offlineClickGuard(event: MouseEvent) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!(link instanceof HTMLAnchorElement) || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
  if (!blockOfflineNavigation(link.href)) return;
  event.preventDefault();
  event.stopPropagation();
}
