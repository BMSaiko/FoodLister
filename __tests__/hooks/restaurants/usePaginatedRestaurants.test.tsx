import { renderHook as render, waitFor, act } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import { createTestClient, withClient } from '../../helpers/queryWrapper';
import {
  usePaginatedRestaurants,
  buildRestaurantParams,
  keepOrder,
  PAGE_SIZE,
} from '@/hooks/restaurants/usePaginatedRestaurants';

let client: QueryClient;
const renderHook = <Result, Props>(hook: (props: Props) => Result, options: { initialProps?: Props } = {}) =>
  render(hook, { ...options, wrapper: withClient(client) });

const fetchMock = jest.fn();
(global as unknown as { fetch: jest.Mock }).fetch = fetchMock;

const page = (n: number, total = 50, hasNext = true) => ({
  ok: true,
  json: async () => ({
    restaurants: Array.from({ length: PAGE_SIZE }, (_, i) => ({ id: `p${n}-${i}`, name: `R${n}-${i}` })),
    pagination: { page: n, limit: PAGE_SIZE, total, hasNext },
  }),
  text: async () => '',
});

const lastUrl = () => new URL(fetchMock.mock.calls.at(-1)![0], 'http://x');

beforeEach(() => {
  client = createTestClient();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string) => page(Number(new URL(url, 'http://x').searchParams.get('page'))));
});

describe('buildRestaurantParams', () => {
  it('envia todos os filtros ao servidor com limit=21', () => {
    const p = buildRestaurantParams(
      2,
      'sushi',
      { cuisines: ['Italiana', 'Japonesa'], priceMin: 10, priceMax: 30, ratingMin: 4, location: ' Porto ' },
      'rating',
      'desc'
    );
    expect(Object.fromEntries(p)).toEqual({
      page: '2',
      limit: '21',
      sort_by: 'rating',
      sort_direction: 'desc',
      search: 'sushi',
      cuisines: 'Italiana,Japonesa',
      price_min: '10',
      price_max: '30',
      rating_min: '4',
      location: 'Porto',
    });
  });

  it('omite filtros vazios e converte random em name', () => {
    const p = buildRestaurantParams(1, null, { cuisines: [], priceMin: null, location: '  ' }, 'random', 'asc');
    expect(Object.fromEntries(p)).toEqual({ page: '1', limit: '21', sort_by: 'name', sort_direction: 'asc' });
  });
});

describe('usePaginatedRestaurants', () => {
  it('nunca usa limit=all e lê o total de pagination.total', async () => {
    const { result } = renderHook(() => usePaginatedRestaurants({ filters: { cuisines: ['Italiana'] } }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(lastUrl().searchParams.get('limit')).toBe('21');
    expect(lastUrl().searchParams.get('cuisines')).toBe('Italiana');
    expect(fetchMock.mock.calls.every((c) => !String(c[0]).includes('limit=all'))).toBe(true);
    expect(result.current.total).toBe(50);
    expect(result.current.restaurants).toHaveLength(21);
  });

  it('loadMore acrescenta a página 2', async () => {
    const { result } = renderHook(() => usePaginatedRestaurants({}));
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.restaurants).toHaveLength(42));
    expect(lastUrl().searchParams.get('page')).toBe('2');
  });

  it('mudar filtros reinicia na página 1 e substitui a lista', async () => {
    const { result, rerender } = renderHook(
      ({ cuisines }) => usePaginatedRestaurants({ filters: { cuisines } }),
      { initialProps: { cuisines: ['Italiana'] } }
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.restaurants).toHaveLength(42));

    rerender({ cuisines: ['Japonesa'] });
    await waitFor(() => expect(lastUrl().searchParams.get('cuisines')).toBe('Japonesa'));
    await waitFor(() => expect(result.current.restaurants).toHaveLength(21));
    expect(lastUrl().searchParams.get('page')).toBe('1');
  });

  it('um objeto de filtros novo mas igual não refaz o pedido', async () => {
    const { result, rerender } = renderHook(() => usePaginatedRestaurants({ filters: { cuisines: ['Italiana'] } }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    const calls = fetchMock.mock.calls.length;
    rerender();
    expect(fetchMock.mock.calls.length).toBe(calls);
  });

  it('ignora a resposta de filtros antigos', async () => {
    let releaseOld: (v: unknown) => void = () => {};
    fetchMock.mockImplementationOnce(() => new Promise((r) => (releaseOld = r)));
    const { result, rerender } = renderHook(
      ({ r }) => usePaginatedRestaurants({ filters: { ratingMin: r } }),
      { initialProps: { r: 3 } }
    );
    rerender({ r: 4 });
    await waitFor(() => expect(result.current.loading).toBe(false));
    const fresh = result.current.restaurants.map((x) => x.id);
    await act(async () => {
      releaseOld({ ok: true, json: async () => ({ restaurants: [{ id: 'old' }], pagination: { total: 1, hasNext: false } }) });
    });
    expect(result.current.restaurants.map((x) => x.id)).toEqual(fresh);
  });

  it('expõe o erro e esvazia a lista quando a API falha', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });
    const { result } = renderHook(() => usePaginatedRestaurants({}));
    await waitFor(() => expect(result.current.error).toContain('500'));
    expect(result.current.restaurants).toEqual([]);
  });

  const ids = (list: { id: string }[]) => list.map((item) => item.id);
  const random = () => usePaginatedRestaurants({ sortBy: 'random' });

  async function openTwoPages() {
    const view = renderHook(random);
    await waitFor(() => expect(view.result.current.loading).toBe(false));
    act(() => view.result.current.loadMore());
    await waitFor(() => expect(view.result.current.restaurants).toHaveLength(42));
    return view;
  }

  it('going back shows every loaded page in the same order without a request', async () => {
    const { result, unmount } = await openTwoPages();
    const before = ids(result.current.restaurants);
    const calls = fetchMock.mock.calls.length;
    unmount();
    const back = renderHook(random);
    expect(back.result.current.loading).toBe(false);
    expect(ids(back.result.current.restaurants)).toEqual(before);
    expect(fetchMock.mock.calls.length).toBe(calls);
  });

  it('a background refresh keeps the shuffled order and brings the new values', async () => {
    const { result } = await openTwoPages();
    const before = ids(result.current.restaurants);
    fetchMock.mockImplementation(async (url: string) => {
      const response = page(Number(new URL(url, 'http://x').searchParams.get('page')));
      const body = await response.json();
      return { ...response, json: async () => ({ ...body, restaurants: body.restaurants.map((r: object) => ({ ...r, name: 'updated' })) }) };
    });
    await act(async () => { await client.invalidateQueries(); });
    await waitFor(() => expect(result.current.restaurants[41].name).toBe('updated'));
    expect(ids(result.current.restaurants)).toEqual(before);
  });

  it('puts photos first in a page and never moves loaded cards when another page arrives', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      const response = page(Number(new URL(url, 'http://x').searchParams.get('page')));
      const body = await response.json();
      const restaurants = body.restaurants.map((r: object, i: number) => ({ ...r, images: i % 2 ? ['https://x/p.jpg'] : [] }));
      return { ...response, json: async () => ({ ...body, restaurants }) };
    });
    const { result } = renderHook(random);
    await waitFor(() => expect(result.current.loading).toBe(false));
    const first = result.current.restaurants;
    expect(first.slice(0, 10).every((r) => r.images?.length)).toBe(true);
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.restaurants).toHaveLength(42));
    expect(ids(result.current.restaurants.slice(0, 21))).toEqual(ids(first));
  });

  it('a failed next page keeps the list and does not retry in a loop', async () => {
    const { result } = renderHook(random);
    await waitFor(() => expect(result.current.loading).toBe(false));
    const { loadMore } = result.current;
    fetchMock.mockClear();
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });
    act(() => loadMore());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.loadingMore).toBe(false));
    expect(result.current.restaurants).toHaveLength(21);
    expect(result.current.error).toBeNull();
    expect(result.current.loadMore).toBe(loadMore);
  });

  it('choosing random again drops the previous order', async () => {
    const { result, rerender } = renderHook(({ sortBy }) => usePaginatedRestaurants({ sortBy }), { initialProps: { sortBy: 'random' } });
    await waitFor(() => expect(result.current.loading).toBe(false));
    rerender({ sortBy: 'rating' });
    await waitFor(() => expect(result.current.loading).toBe(false));
    const calls = fetchMock.mock.calls.length;
    act(() => result.current.reshuffle());
    rerender({ sortBy: 'random' });
    await waitFor(() => expect(fetchMock.mock.calls.length).toBe(calls + 1));
    await waitFor(() => expect(result.current.loading).toBe(false));
  });
});

describe('keepOrder', () => {
  it('keeps known items in place, drops removed ones and appends new ones', () => {
    const list = (...ids: string[]) => ids.map((id) => ({ id })) as Parameters<typeof keepOrder>[0];
    expect(keepOrder(list('c', 'a', 'b'), list('a', 'b', 'd')).map((r) => r.id)).toEqual(['a', 'b', 'd']);
    expect(keepOrder(list('c', 'a'), list('a', 'b', 'c')).map((r) => r.id)).toEqual(['c', 'a', 'b']);
  });
});
