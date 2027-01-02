export type ConnectionStatus = 'online' | 'slow' | 'offline';

export interface ConnectionSnapshot {
  status: ConnectionStatus;
  restored: boolean;
}

export const SLOW_AFTER_MS = 5000;
export const RESTORED_FOR_MS = 3000;
export const MIN_PROBE_MS = 2000;
export const MAX_PROBE_MS = 30000;
const PROBE_TIMEOUT_MS = 5000;

const INITIAL: ConnectionSnapshot = { status: 'online', restored: false };

export type RequestOutcome = 'response' | 'network-failure' | 'cancelled';

export function createConnection(probeRequest: (signal: AbortSignal) => Promise<unknown>) {
  let snapshot = INITIAL;
  let offline = false;
  let slowRequests = 0;
  let delay = MIN_PROBE_MS;
  let probeTimer: ReturnType<typeof setTimeout> | null = null;
  let restoredTimer: ReturnType<typeof setTimeout> | null = null;
  let probing = false;
  let detach = () => {};
  const listeners = new Set<() => void>();

  const publish = (restored = snapshot.restored) => {
    const status: ConnectionStatus = offline ? 'offline' : slowRequests > 0 ? 'slow' : 'online';
    if (status === snapshot.status && restored === snapshot.restored) return;
    snapshot = { status, restored };
    listeners.forEach(listener => listener());
  };

  const clearProbe = () => {
    if (probeTimer !== null) clearTimeout(probeTimer);
    probeTimer = null;
  };

  const clearRestored = () => {
    if (restoredTimer !== null) clearTimeout(restoredTimer);
    restoredTimer = null;
  };

  const goOffline = () => {
    if (offline) return;
    offline = true;
    delay = MIN_PROBE_MS;
    clearRestored();
    publish(false);
    scheduleProbe();
  };

  const goOnline = () => {
    if (!offline) return;
    offline = false;
    clearProbe();
    clearRestored();
    publish(true);
    restoredTimer = setTimeout(() => publish(false), RESTORED_FOR_MS);
  };

  const reachable = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
    try {
      await probeRequest(controller.signal);
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  };

  const verify = async () => {
    if (probing) return;
    probing = true;
    const ok = await reachable();
    probing = false;
    if (ok) goOnline();
    else if (!offline) goOffline();
    else {
      delay = Math.min(delay * 2, MAX_PROBE_MS);
      scheduleProbe();
    }
  };

  const hidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';

  function scheduleProbe() {
    clearProbe();
    if (!offline || hidden()) return;
    probeTimer = setTimeout(() => void verify(), delay);
  }

  const track = () => {
    let slow = false;
    let finished = false;
    const timer = setTimeout(() => {
      slow = true;
      slowRequests += 1;
      publish();
    }, SLOW_AFTER_MS);

    return (outcome: RequestOutcome) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (slow) slowRequests -= 1;
      if (outcome === 'response' && navigator.onLine !== false) goOnline();
      publish();
      if (outcome === 'network-failure' && !offline) void verify();
    };
  };

  const attach = () => {
    detach();
    const handleOnline = () => void verify();
    const handleVisibility = () => {
      if (hidden()) clearProbe();
      else if (offline) void verify();
    };
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);
    if (navigator.onLine === false) goOffline();
    detach = () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearProbe();
    };
    return detach;
  };

  return {
    attach,
    track,
    getSnapshot: () => snapshot,
    getServerSnapshot: () => INITIAL,
    isOffline: () => offline,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const connection = createConnection(async signal => {
  const response = await fetch('/health.json', { cache: 'no-store', signal });
  if (!response.ok && response.status !== 404) throw new Error('unreachable');
});

export async function trackedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const done = connection.track();
  try {
    const response = await fetch(input, init);
    done('response');
    return response;
  } catch (error) {
    done(error instanceof TypeError ? 'network-failure' : 'cancelled');
    throw error;
  }
}
