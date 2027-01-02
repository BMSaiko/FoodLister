type Listener = () => void;

let waiting: ServiceWorker | null = null;
const listeners = new Set<Listener>();

export function setWaitingWorker(worker: ServiceWorker | null) {
  waiting = worker;
  listeners.forEach(listener => listener());
}

export const getWaitingWorker = () => waiting;

export function subscribeWaitingWorker(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
