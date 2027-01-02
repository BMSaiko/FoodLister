import { QueryObserver } from '@tanstack/react-query';
import { createQueryClient, GC_TIME } from '@/libs/query/client';
import { fetchJson, HttpError } from '@/libs/query/fetcher';
import { AFFECTED, invalidateAfter, type WriteEvent } from '@/libs/query/invalidate';
import { queryKeys, resourceOf, viewerOf } from '@/libs/query/keys';

const respond = (status: number, body: unknown = {}) => ({ ok: status < 400, status, json: async () => body });
const fetchMock = jest.fn();

beforeEach(() => {
  sessionStorage.clear();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe('fetchJson', () => {
  it('returns the body and carries the status of a failure', async () => {
    fetchMock.mockResolvedValueOnce(respond(200, { ok: 1 })).mockResolvedValueOnce(respond(404, { error: 'gone' }));
    await expect(fetchJson('/api/a')).resolves.toEqual({ ok: 1 });
    await expect(fetchJson('/api/a')).rejects.toMatchObject({ status: 404, message: 'gone' });
  });

  it('forwards an external abort and reports its own timeout', async () => {
    fetchMock.mockImplementation((_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    }));
    const controller = new AbortController();
    const aborted = fetchJson('/api/a', { signal: controller.signal });
    controller.abort();
    await expect(aborted).rejects.toMatchObject({ name: 'AbortError' });
    await expect(fetchJson('/api/a', { timeout: 5 })).rejects.toThrow('Request timeout');
  });
});

describe('query keys', () => {
  it('expose the resource and the viewer', () => {
    const own = queryKeys.viewer('A', 'lists', { page: 1 });
    expect([resourceOf(own), viewerOf(own)]).toEqual(['lists', 'A']);
    const shared = queryKeys.public('restaurants', {});
    expect([resourceOf(shared), viewerOf(shared)]).toEqual(['restaurants', null]);
  });
});

describe('query client', () => {
  it.each([401, 403, 404])('drops the cached data on %i without retrying', async status => {
    const client = createQueryClient();
    const queryKey = queryKeys.viewer('A', 'list', '1');
    client.setQueryData(queryKey, { name: 'old' });
    const queryFn = jest.fn(async () => { throw new HttpError(status); });
    await expect(client.fetchQuery({ queryKey, queryFn, staleTime: 0, retry: client.getDefaultOptions().queries?.retry })).rejects.toThrow();
    expect(queryFn).toHaveBeenCalledTimes(1);
    expect(client.getQueryData(queryKey)).toBeUndefined();
    client.clear();
  });

  it('keeps the cached data when a refresh fails for another reason', async () => {
    const client = createQueryClient();
    const queryKey = queryKeys.viewer('A', 'list', '1');
    client.setQueryData(queryKey, { name: 'old' });
    await expect(client.fetchQuery({ queryKey, queryFn: async () => { throw new HttpError(500); }, staleTime: 0, retry: false })).rejects.toThrow();
    expect(client.getQueryData(queryKey)).toEqual({ name: 'old' });
    client.clear();
  });

  it('frees unused data within 30 minutes', () => {
    expect(GC_TIME).toBeLessThanOrEqual(30 * 60 * 1000);
  });

  it('shares one request between simultaneous readers', async () => {
    const client = createQueryClient();
    fetchMock.mockResolvedValue(respond(200, { n: 1 }));
    const options = { queryKey: queryKeys.public('cuisines'), queryFn: () => fetchJson('/api/cuisine-types') };
    const stops = [1, 2].map(() => new QueryObserver(client, options).subscribe(() => {}));
    await client.ensureQueryData(options);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    stops.forEach(stop => stop());
    client.clear();
  });
});

describe('invalidateAfter', () => {
  const alwaysLoaded = [
    'restaurant', 'lists', 'list', 'feed', 'meals', 'meal', 'profile', 'profile-restaurants',
    'profile-meals', 'follow', 'notifications', 'search', 'location',
  ] as const;

  it.each(Object.keys(AFFECTED) as WriteEvent[])('marks only what a %s write affects as stale', async event => {
    const client = createQueryClient();
    const hit = queryKeys.viewer('A', alwaysLoaded.find(resource => AFFECTED[event].includes(resource))!, '1');
    const miss = queryKeys.viewer('A', alwaysLoaded.find(resource => !AFFECTED[event].includes(resource))!, 'x');
    client.setQueryData(hit, {});
    client.setQueryData(miss, {});
    await invalidateAfter(client, event);
    expect(client.getQueryState(hit)?.isInvalidated).toBe(true);
    expect(client.getQueryState(miss)?.isInvalidated).toBe(false);
    client.clear();
  });

  const everyKey = [
    ...(['restaurants', 'restaurants-nearby', 'restaurants-map', 'cuisines', 'hero', 'home-stats'] as const).map(name => queryKeys.public(name)),
    ...([
      'restaurant', 'lists', 'list', 'feed', 'meals', 'meal', 'profile', 'profile-restaurants', 'profile-meals', 'follow', 'search', 'location',
    ] as const).map(name => queryKeys.viewer('A', name)),
  ];

  it.each([
    ['restaurant', ['restaurants', 'restaurants-nearby', 'restaurants-map', 'cuisines', 'hero', 'home-stats', 'restaurant', 'lists', 'list', 'feed', 'meals', 'meal', 'profile', 'profile-restaurants', 'search']],
    ['review', ['restaurants', 'restaurants-nearby', 'restaurants-map', 'hero', 'home-stats', 'restaurant', 'list', 'feed', 'profile', 'profile-restaurants']],
    ['list', ['home-stats', 'restaurant', 'lists', 'list', 'feed', 'profile', 'search']],
    ['meal', ['feed', 'meals', 'meal', 'profile-meals']],
    ['profile', ['restaurant', 'lists', 'list', 'feed', 'meals', 'meal', 'profile', 'search']],
    ['follow', ['feed', 'profile', 'follow']],
  ] as [WriteEvent, string[]][])('a %s write reaches exactly the screens that show it', async (event, expected) => {
    const client = createQueryClient();
    everyKey.forEach(key => client.setQueryData(key, {}));
    await invalidateAfter(client, event);
    const stale = everyKey.filter(key => client.getQueryState(key)?.isInvalidated).map(resourceOf);
    expect(stale.sort()).toEqual([...expected].sort());
    client.clear();
  });

  it('refetches what is on screen, unless the page is being left', async () => {
    const client = createQueryClient();
    const queryKey = queryKeys.viewer('A', 'list', '1');
    const queryFn = jest.fn(async () => ({}));
    client.setQueryData(queryKey, {});
    const stop = new QueryObserver(client, { queryKey, queryFn }).subscribe(() => {});
    await invalidateAfter(client, 'list', { leavingPage: true });
    expect(queryFn).not.toHaveBeenCalled();
    expect(client.getQueryState(queryKey)?.isInvalidated).toBe(true);
    await invalidateAfter(client, 'list');
    expect(queryFn).toHaveBeenCalledTimes(1);
    stop();
    client.clear();
  });

  it('drops the extra profile pages, which nothing reloads by itself', async () => {
    const client = createQueryClient();
    const lists = queryKeys.viewer('A', 'profile-lists', 'A');
    const reviews = queryKeys.viewer('A', 'profile-reviews', 'A');
    client.setQueryData(lists, { pages: [1, 2] });
    client.setQueryData(reviews, { pages: [1, 2] });
    await invalidateAfter(client, 'list');
    expect(client.getQueryData(lists)).toBeUndefined();
    expect(client.getQueryData(reviews)).toBeDefined();
    await invalidateAfter(client, 'review');
    expect(client.getQueryData(reviews)).toBeUndefined();
    client.clear();
  });

  it('makes the next request skip copies kept by the browser', async () => {
    fetchMock.mockResolvedValue(respond(200));
    const client = createQueryClient();
    await fetchJson('/api/users/A/restaurants?page=1');
    await invalidateAfter(client, 'review');
    await fetchJson('/api/users/A/restaurants?page=1');
    const [before, after] = fetchMock.mock.calls.map(([url]) => url);
    expect(after).not.toBe(before);
    expect(after).toMatch(/\?page=1&v=/);
  });
});
