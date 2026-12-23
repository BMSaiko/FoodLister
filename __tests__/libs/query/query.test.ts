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
  it.each(Object.keys(AFFECTED) as WriteEvent[])('marks only what a %s write affects as stale', async event => {
    const client = createQueryClient();
    const hit = queryKeys.viewer('A', AFFECTED[event].includes('list') ? 'list' : 'feed', '1');
    const miss = queryKeys.viewer('A', event === 'follow' ? 'meals' : 'follow', 'x');
    client.setQueryData(hit, {});
    client.setQueryData(miss, {});
    await invalidateAfter(client, event);
    expect(client.getQueryState(hit)?.isInvalidated).toBe(true);
    expect(client.getQueryState(miss)?.isInvalidated).toBe(false);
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
