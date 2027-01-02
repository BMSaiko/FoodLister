import { createConnection, MAX_PROBE_MS, RESTORED_FOR_MS, SLOW_AFTER_MS } from '@/libs/network/connection';

let visibility: DocumentVisibilityState = 'visible';

beforeEach(() => {
  jest.useFakeTimers();
  visibility = 'visible';
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
});

afterEach(() => jest.useRealTimers());

const setup = (reachable = { value: true }) => {
  const probe = jest.fn(async () => {
    if (!reachable.value) throw new TypeError('Failed to fetch');
  });
  const connection = createConnection(probe);
  const detach = connection.attach();
  const seen: string[] = [];
  connection.subscribe(() => seen.push(connection.getSnapshot().status));
  return { connection, probe, reachable, detach, seen };
};

const fire = async (type: 'online' | 'offline') => {
  window.dispatchEvent(new Event(type));
  await jest.advanceTimersByTimeAsync(0);
};

describe('connection', () => {
  it('goes offline on the browser event and reports restored for a short while', async () => {
    const { connection } = setup();
    await fire('offline');
    expect(connection.getSnapshot()).toEqual({ status: 'offline', restored: false });
    await fire('online');
    expect(connection.getSnapshot()).toEqual({ status: 'online', restored: true });
    await jest.advanceTimersByTimeAsync(RESTORED_FOR_MS);
    expect(connection.getSnapshot().restored).toBe(false);
  });

  it('ignores a late response while the browser reports no network', async () => {
    const { connection } = setup();
    const done = connection.track();
    const onLine = jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await fire('offline');
    done('response');
    expect(connection.getSnapshot().status).toBe('offline');
    onLine.mockRestore();
  });

  it('flags a request pending for too long and clears it on response', async () => {
    const { connection } = setup();
    const done = connection.track();
    await jest.advanceTimersByTimeAsync(SLOW_AFTER_MS - 1000);
    expect(connection.getSnapshot().status).toBe('online');
    await jest.advanceTimersByTimeAsync(1000);
    expect(connection.getSnapshot().status).toBe('slow');
    done('response');
    expect(connection.getSnapshot().status).toBe('online');
  });

  it('probes after a network failure and only then declares offline', async () => {
    const reachable = { value: false };
    const { connection, probe } = setup(reachable);
    expect(probe).not.toHaveBeenCalled();
    connection.track()('network-failure');
    await jest.advanceTimersByTimeAsync(0);
    expect(connection.getSnapshot().status).toBe('offline');
  });

  it('stays online when the probe succeeds after a failure', async () => {
    const { connection, seen } = setup();
    connection.track()('network-failure');
    await jest.advanceTimersByTimeAsync(0);
    expect(connection.getSnapshot().status).toBe('online');
    expect(seen).toEqual([]);
  });

  it('backs off up to the cap and recovers on its own', async () => {
    const reachable = { value: false };
    const { connection, probe } = setup(reachable);
    await fire('offline');
    await jest.advanceTimersByTimeAsync(5 * MAX_PROBE_MS);
    expect(probe.mock.calls.length).toBeLessThan(10);
    reachable.value = true;
    await jest.advanceTimersByTimeAsync(MAX_PROBE_MS);
    expect(connection.getSnapshot().status).toBe('online');
  });

  it('does not probe while the tab is hidden', async () => {
    const { probe } = setup({ value: false });
    visibility = 'hidden';
    await fire('offline');
    await jest.advanceTimersByTimeAsync(5 * MAX_PROBE_MS);
    expect(probe).not.toHaveBeenCalled();
  });

  it('does not report a flapping browser event as restored while unreachable', async () => {
    const { connection, seen } = setup({ value: false });
    await fire('offline');
    await fire('online');
    await fire('online');
    expect(connection.getSnapshot().status).toBe('offline');
    expect(seen).toEqual(['offline']);
  });
});
