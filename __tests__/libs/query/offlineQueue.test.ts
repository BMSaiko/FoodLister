import { createOfflineQueue, QUEUE_MAX_AGE_MS } from '@/libs/query/offlineQueue';
import { ANONYMOUS_VIEWER } from '@/libs/query/keys';

const like = (desired: boolean, id = 'l1') => ({ type: 'like' as const, ids: [id], desired });
const reply = (status: number, headers: Record<string, string> = {}) => ({
  ok: status < 300,
  status,
  headers: { get: (name: string) => headers[name] ?? null },
});

describe('offlineQueue', () => {
  let now: number;
  let request: jest.Mock;
  let wait: jest.Mock;

  const make = (viewer = 'user-a') => {
    const queue = createOfflineQueue({ request, wait, now: () => now, storage: () => window.sessionStorage });
    queue.setViewer(viewer);
    return queue;
  };

  beforeEach(() => {
    window.sessionStorage.clear();
    now = 1_000_000;
    request = jest.fn().mockResolvedValue(reply(200));
    wait = jest.fn().mockResolvedValue(undefined);
  });

  it('collapses like, unlike, like into one request with the final state', async () => {
    const queue = make();
    queue.enqueue([like(true)]);
    queue.enqueue([like(false)]);
    queue.enqueue([like(true)]);
    await queue.flush();
    expect(request).toHaveBeenCalledTimes(1);
    expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({ liked: true });
    expect(queue.pending()).toHaveLength(0);
  });

  it('sends nothing when the final state equals the confirmed one', async () => {
    const queue = make();
    queue.enqueue([like(true)]);
    queue.enqueue([like(false)]);
    await queue.flush();
    expect(request).not.toHaveBeenCalled();
  });

  it('replaces a meal answer instead of cancelling it', () => {
    const queue = make();
    queue.enqueue([{ type: 'meal-answer', ids: ['m1'], desired: 'accepted' }]);
    queue.enqueue([{ type: 'meal-answer', ids: ['m1'], desired: 'declined' }]);
    expect(queue.pending().map(action => action.desired)).toEqual(['declined']);
  });

  it('stores only type, ids, desired state, user and time, and survives a reload', () => {
    make().enqueue([like(true)]);
    const stored = JSON.parse(window.sessionStorage.getItem('foodlister:offline-queue')!);
    expect(Object.keys(stored[0]).sort()).toEqual(['at', 'desired', 'ids', 'type', 'userId']);
    expect(make().pending()).toHaveLength(1);
  });

  it('never sends one user action as another and drops it', async () => {
    make('user-a').enqueue([like(true)]);
    const queue = make('user-b');
    await queue.flush();
    expect(request).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem('foodlister:offline-queue')).toBeNull();
  });

  it('refuses to queue for a signed out visitor', () => {
    expect(make(ANONYMOUS_VIEWER).enqueue([like(true)])).toBe(false);
  });

  it('keeps the queue on 401 and stops', async () => {
    request.mockResolvedValue(reply(401));
    const queue = make();
    queue.enqueue([like(true), like(true, 'l2')]);
    const report = await queue.flush();
    expect(report.unauthorized).toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
    expect(queue.pending()).toHaveLength(2);
  });

  it.each([403, 404, 409])('drops the action on %i', async status => {
    request.mockResolvedValue(reply(status));
    const queue = make();
    queue.enqueue([like(true)]);
    const report = await queue.flush();
    expect(report.failed.map(failure => failure.status)).toEqual([status]);
    expect(queue.pending()).toHaveLength(0);
  });

  it('retries 5xx three times with growing waits, then gives up', async () => {
    request.mockResolvedValue(reply(503));
    const queue = make();
    queue.enqueue([like(true)]);
    const report = await queue.flush();
    expect(request).toHaveBeenCalledTimes(4);
    expect(wait.mock.calls.map(call => call[0])).toEqual([1000, 2000, 4000]);
    expect(report.failed).toHaveLength(1);
    expect(queue.pending()).toHaveLength(0);
  });

  it('honours Retry-After on 429', async () => {
    request.mockResolvedValueOnce(reply(429, { 'Retry-After': '7' }));
    const queue = make();
    queue.enqueue([like(true)]);
    await queue.flush();
    expect(wait).toHaveBeenCalledWith(7000);
    expect(queue.pending()).toHaveLength(0);
  });

  it('keeps the action when the network fails', async () => {
    request.mockRejectedValue(new TypeError('Failed to fetch'));
    const queue = make();
    queue.enqueue([like(true)]);
    await queue.flush();
    expect(queue.pending()).toHaveLength(1);
  });

  it('holds actions older than the limit until asked', async () => {
    const queue = make();
    queue.enqueue([like(true)]);
    now += QUEUE_MAX_AGE_MS + 1;
    const report = await queue.flush();
    expect(report.stale).toBe(1);
    expect(request).not.toHaveBeenCalled();
    await queue.flush({ includeStale: true });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('sends the opposite state when the user toggles back while the request is in flight', async () => {
    const queue = make();
    let release: (value: unknown) => void = () => {};
    request.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
    queue.enqueue([like(true)]);
    const flushing = queue.flush();
    queue.enqueue([like(false)]);
    release(reply(200));
    await flushing;
    expect(request.mock.calls.map(call => JSON.parse(call[1].body).liked)).toEqual([true, false]);
  });

  it('builds the request of each listed action', async () => {
    const queue = make();
    queue.enqueue([
      { type: 'follow', ids: ['u2'], desired: true },
      { type: 'list-item', ids: ['l1', 'r1'], desired: true },
      { type: 'list-item', ids: ['l1', 'r2'], desired: false },
      { type: 'meal-answer', ids: ['m1'], desired: 'accepted' },
      { type: 'notification-read', ids: ['n1'], desired: true },
      { type: 'preference', ids: ['weekly_digest'], desired: false },
    ]);
    await queue.flush();
    expect(request.mock.calls.map(([url, init]) => [init.method, url, init.body ? JSON.parse(init.body) : null])).toEqual([
      ['POST', '/api/users/u2/follow', { following: true }],
      ['POST', '/api/lists/l1/restaurants', { restaurantId: 'r1' }],
      ['DELETE', '/api/lists/l1/restaurants/r2', null],
      ['PATCH', '/api/meals/participants', { mealId: 'm1', status: 'accepted' }],
      ['PATCH', '/api/notifications', { notificationId: 'n1', read: true }],
      ['PUT', '/api/notifications/preferences', { weekly_digest: false }],
    ]);
  });
});
