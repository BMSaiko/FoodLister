import { render, waitFor } from '@testing-library/react';
import ServiceWorkerManager from '@/components/pwa/ServiceWorkerManager';
import { getWaitingWorker, setWaitingWorker } from '@/libs/pwa/updateStore';
import { SKIP_WAITING_MESSAGE } from '@/libs/pwa/worker-source';

const remove = jest.fn(async () => true);

const setup = (cacheNames: string[]) => {
  remove.mockClear();
  const waiting = { postMessage: jest.fn() };
  const registration = { waiting, addEventListener: jest.fn() };
  const register = jest.fn().mockResolvedValue(registration);
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { controller: {}, register } });
  Object.defineProperty(window, 'caches', { configurable: true, value: { keys: async () => cacheNames, delete: remove } });
  render(<ServiceWorkerManager disabled={false} />);
  return waiting;
};

describe('ServiceWorkerManager with a waiting worker', () => {
  beforeEach(() => {
    jest.replaceProperty(process.env, 'NODE_ENV', 'production');
    setWaitingWorker(null);
  });
  afterEach(() => jest.restoreAllMocks());

  it('activates it at once while legacy caches remain', async () => {
    const waiting = setup(['start-url', 'foodlister-offline-a']);
    await waitFor(() => expect(waiting.postMessage).toHaveBeenCalledWith({ type: SKIP_WAITING_MESSAGE }));
    await waitFor(() => expect(remove.mock.calls).toEqual([['start-url']]));
    expect(getWaitingWorker()).toBeNull();
  });

  it('leaves the decision to the person otherwise', async () => {
    const waiting = setup(['foodlister-offline-a']);
    await waitFor(() => expect(getWaitingWorker()).toBe(waiting));
    expect(waiting.postMessage).not.toHaveBeenCalled();
  });

  it('follows a worker that was already installing when registration resolved', async () => {
    const listeners: Array<() => void> = [];
    const installing = { state: 'installing', addEventListener: (_: string, listener: () => void) => listeners.push(listener) };
    const waiting = { postMessage: jest.fn() };
    const registration: Record<string, unknown> = { waiting: null, installing, addEventListener: jest.fn() };
    const register = jest.fn().mockResolvedValue(registration);
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { controller: {}, register } });
    Object.defineProperty(window, 'caches', { configurable: true, value: { keys: async () => [] } });
    render(<ServiceWorkerManager disabled={false} />);
    await waitFor(() => expect(listeners).toHaveLength(1));
    installing.state = 'installed';
    registration.waiting = waiting;
    listeners[0]();
    await waitFor(() => expect(getWaitingWorker()).toBe(waiting));
  });
});
