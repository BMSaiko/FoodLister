import { act, renderHook, waitFor } from '@testing-library/react';
import { useFollow } from '@/hooks/users/useFollow';
import { useProfilePages } from '@/hooks/users/useProfilePages';
import { useProfileRestaurants } from '@/hooks/users/useProfileRestaurants';
import { useUserProfile } from '@/hooks/users/useUserProfile';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

const get = jest.fn();
let unstable = false;
jest.mock('@/hooks/auth/useApiClient', () => ({
  useApiClient: () => ({ get: unstable ? (...a: unknown[]) => get(...a) : get }),
}));
const auth = { user: { id: 'viewer' }, loading: false };
jest.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));

const json = (data: unknown, status = 200) => ({ ok: status === 200, status, json: async () => data });
const wrapper = () => withClient(createTestClient());
const count = (part: string) => get.mock.calls.filter(([url]) => String(url).includes(part)).length;

type Seen = { loading: boolean; profile: unknown; error: string | null };
const flashes = (renders: Seen[]) => renders.filter(r => !r.loading && !r.profile && !r.error);

beforeEach(() => {
  get.mockReset();
  unstable = false;
});

describe('useUserProfile', () => {
  it('never renders without loading, profile or error', () => {
    get.mockReturnValue(new Promise(() => {}));
    const renders: Seen[] = [];
    renderHook(() => {
      renders.push(useUserProfile('u-pend'));
    }, { wrapper: wrapper() });
    expect(renders[0].loading).toBe(true);
    expect(flashes(renders)).toHaveLength(0);
  });

  it('is not loading without a user id', () => {
    const { result } = renderHook(() => useUserProfile(''), { wrapper: wrapper() });
    expect(result.current.loading).toBe(false);
    expect(get).not.toHaveBeenCalled();
  });

  it('loads an existing profile', async () => {
    get.mockResolvedValue(json({ id: 'u-ok', name: 'Ana', accessLevel: 'PUBLIC' }));
    const { result } = renderHook(() => useUserProfile('u-ok'), { wrapper: wrapper() });
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.profile?.name).toBe('Ana');
    expect(result.current.error).toBeNull();
  });

  it('shows the message of the server on a 404, without retrying', async () => {
    get.mockResolvedValue(json({ error: 'Utilizador não encontrado' }, 404));
    const { result } = renderHook(() => useUserProfile('u-404'), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.profile).toBeNull();
    expect(result.current.error).toBe('Utilizador não encontrado');
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('ends with a message on a network error', async () => {
    get.mockRejectedValue(new Error('Network down'));
    const { result } = renderHook(() => useUserProfile('u-net'), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.profile).toBeNull();
    expect(result.current.error).toBe('Network down');
  });

  it('comes back from the cache without loading or asking again', async () => {
    get.mockResolvedValue(json({ id: 'u-back', name: 'Ana' }));
    const shared = wrapper();
    const first = renderHook(() => useUserProfile('u-back'), { wrapper: shared });
    await waitFor(() => expect(first.result.current.profile).not.toBeNull());
    first.unmount();
    const { result } = renderHook(() => useUserProfile('u-back'), { wrapper: shared });
    expect(result.current.loading).toBe(false);
    expect(result.current.profile?.name).toBe('Ana');
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('keeps loading when the restaurants answer before the profile', async () => {
    let resolveProfile: (value: unknown) => void = () => {};
    get.mockImplementation((url: string) =>
      url.includes('/restaurants')
        ? Promise.resolve(json({ data: [{ id: 'r1' }] }))
        : new Promise(resolve => { resolveProfile = resolve; }));
    const renders: Seen[] = [];
    const { result } = renderHook(() => {
      const profile = useUserProfile('u-race');
      renders.push(profile);
      return { ...profile, restaurants: useProfileRestaurants('u-race').restaurants };
    }, { wrapper: wrapper() });
    await waitFor(() => expect(result.current.restaurants).toHaveLength(1));
    expect(result.current.loading).toBe(true);
    resolveProfile(json({ id: 'u-race', name: 'Ana', accessLevel: 'PUBLIC' }));
    await waitFor(() => expect(result.current.profile?.name).toBe('Ana'));
    expect(flashes(renders)).toHaveLength(0);
  });

  it('asks once per endpoint with an unstable client and repeated renders', async () => {
    get.mockImplementation(async () => json({ id: 'u-dup', data: [], hasMore: false, total: 5 }));
    unstable = true;
    const first = [{ id: 'x1' }];
    const { result, rerender } = renderHook(() => ({
      profile: useUserProfile('u-dup'),
      restaurants: useProfileRestaurants('u-dup'),
      reviews: useProfilePages('reviews', 'u-dup', first, 5),
      lists: useProfilePages('lists', 'u-dup', first, 5),
    }), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.profile.loading).toBe(false));
    rerender();
    rerender();
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    expect(get.mock.calls.filter(([url]) => !String(url).includes('u-dup/'))).toHaveLength(1);
    expect(count('/u-dup/restaurants')).toBe(1);
    expect(count('/u-dup/reviews') + count('/u-dup/lists')).toBe(0);
    act(() => { result.current.reviews.loadMore(); result.current.lists.loadMore(); });
    await waitFor(() => expect(result.current.lists.hasMore).toBe(false));
    expect(count('/u-dup/reviews')).toBe(1);
    expect(count('/u-dup/lists')).toBe(1);
  });
});

describe('useProfilePages', () => {
  it('starts on page 2, adds without duplicates and stops at the end', async () => {
    get.mockResolvedValue(json({ data: [{ id: 'a' }, { id: 'b' }], total: 2, hasMore: false }));
    const first = [{ id: 'a' }];
    const { result } = renderHook(() => useProfilePages('reviews', 'u1', first, 2), { wrapper: wrapper() });
    expect(result.current.hasMore).toBe(true);
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.items.map(({ id }) => id)).toEqual(['a', 'b']));
    expect(get.mock.calls[0][0]).toContain('page=2');
    expect(result.current.hasMore).toBe(false);
    expect(result.current.total).toBe(2);
  });
});

describe('useProfileRestaurants', () => {
  it('falls back to the first page when loading everything fails', async () => {
    get.mockImplementation(async (url: string) =>
      url.includes('loadAll') ? json({ error: 'slow' }, 500) : json({ data: [{ id: 'r1' }] }));
    const { result } = renderHook(() => useProfileRestaurants('u1'), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.restaurants).toHaveLength(1));
    await act(async () => { await result.current.loadAll(); });
    expect(count('loadAll=true')).toBe(1);
    expect(count('page=1')).toBe(2);
    expect(result.current).toMatchObject({ complete: false, loadingAll: false, error: null });
    expect(result.current.restaurants).toHaveLength(1);
  });

  it('removes a restaurant from the list and from the profile total', async () => {
    get.mockImplementation(async (url: string) => url.includes('/restaurants')
      ? json({ data: [{ id: 'r1' }, { id: 'r2' }] })
      : json({ id: 'u1', stats: { totalRestaurantsAdded: 2 } }));
    const { result } = renderHook(() => ({
      profile: useUserProfile('u1').profile,
      list: useProfileRestaurants('u1'),
    }), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.list.restaurants).toHaveLength(2));
    await waitFor(() => expect(result.current.profile).not.toBeNull());
    await act(async () => { await result.current.list.remove('r1'); });
    await waitFor(() => expect(result.current.list.restaurants.map(({ id }) => id)).toEqual(['r2']));
    expect(result.current.profile?.stats?.totalRestaurantsAdded).toBe(1);
  });
});

describe('useFollow', () => {
  const setup = async (answer: () => Promise<unknown>) => {
    let server = { following: false, followers: 3 };
    global.fetch = jest.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        const response = (await answer()) as ReturnType<typeof json>;
        server = (await response.json()) as typeof server;
        return response;
      }
      return json(server);
    }) as unknown as typeof fetch;
    const { result } = renderHook(() => useFollow('u2', true), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.followers).toBe(3));
    return result;
  };

  it('changes at once and keeps the answer of the server', async () => {
    let answer: (value: unknown) => void = () => {};
    const result = await setup(() => new Promise(resolve => { answer = resolve; }));
    act(() => { result.current.toggle(true); });
    await waitFor(() => expect(result.current).toMatchObject({ following: true, followers: 4 }));
    await act(async () => {
      answer(json({ following: true, followers: 9 }));
    });
    await waitFor(() => expect(result.current).toMatchObject({ following: true, followers: 9, toggling: false }));
  });

  it('goes back when the request fails', async () => {
    const result = await setup(async () => json({ error: 'Bloqueado' }, 500));
    await act(async () => { result.current.toggle(true); });
    await waitFor(() => expect(result.current).toMatchObject({ following: false, followers: 3, toggling: false }));
  });
});
