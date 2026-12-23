import { renderHook as render, waitFor, act } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import { useRestaurantDetail } from '@/hooks/restaurants/useRestaurantDetail';
import { createTestClient, withClient } from '../helpers/queryWrapper';

const get = jest.fn();
const post = jest.fn();
const del = jest.fn();

jest.mock('@/hooks/auth/usePublicApiClient', () => ({
  usePublicApiClient: () => ({ post, del }),
}));
jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => mockViewer }));

let mockViewer: string | undefined;
let stored: ReturnType<typeof review>[];
let client: QueryClient;
const renderHook = <T,>(hook: () => T) => render(hook, { wrapper: withClient(client) });

const json = (data: unknown, ok = true, status = ok ? 200 : 500) => ({ ok, status, json: async () => data, text: async () => '' });
const restaurant = { id: 'r1', name: 'Tasca', rating: 4, lists: [{ id: 'l1' }], cuisine_types: [{ id: 'c1' }] };
const review = (id: string) => ({ id, user_id: 'u1', user: {}, rating: 5 });

beforeEach(() => {
  jest.clearAllMocks();
  mockViewer = 'u1';
  stored = [review('a')];
  client = createTestClient();
  global.fetch = get as unknown as typeof fetch;
  get.mockImplementation(async (url: string) => {
    if (url.startsWith('/api/reviews')) return json({ reviews: stored });
    return json({ restaurant });
  });
});

describe('useRestaurantDetail', () => {
  it('carrega restaurante, listas, cozinhas e avaliações', async () => {
    const { result } = renderHook(() => useRestaurantDetail('r1'));
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.restaurant?.name).toBe('Tasca');
    expect(result.current.lists).toHaveLength(1);
    expect(result.current.cuisineTypes).toHaveLength(1);
    expect(result.current.reviews).toHaveLength(1);
    expect(result.current.reviewCount).toBe(1);
  });

  it('notFound quando a API não devolve restaurante', async () => {
    get.mockImplementation(async (url: string) =>
      url.startsWith('/api/reviews') ? json({ reviews: [] }) : json({ error: 'x' }, false, 404));
    const { result } = renderHook(() => useRestaurantDetail('r1'));
    await waitFor(() => expect(result.current.status).toBe('notFound'));
  });

  it('error quando o pedido do restaurante falha', async () => {
    get.mockRejectedValue(new Error('HTTP 500'));
    const { result } = renderHook(() => useRestaurantDetail('r1'));
    await waitFor(() => expect(result.current.status).toBe('error'));
  });

  it('avaliações falhadas não impedem a página', async () => {
    get.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/reviews')) throw new Error('boom');
      return json({ restaurant });
    });
    const { result } = renderHook(() => useRestaurantDetail('r1'));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.reviews).toEqual([]);
  });

  it('onReviewSubmitted: nova soma 1, edição não soma; atualiza rating', async () => {
    post.mockResolvedValue(json({ restaurant: { rating: 4.5 } }));
    const { result } = renderHook(() => useRestaurantDetail('r1'));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    stored = [review('b'), review('a')];
    await act(async () => { await result.current.onReviewSubmitted(review('b') as any); });
    await waitFor(() => expect(result.current.reviewCount).toBe(2));
    expect(post).toHaveBeenCalledWith('/api/restaurants/r1/rating', {});

    stored = [{ ...review('b'), rating: 3 }, review('a')];
    await act(async () => { await result.current.onReviewSubmitted({ ...review('b'), rating: 3 } as any); });
    await waitFor(() => expect(result.current.reviewCount).toBe(2));
    await waitFor(() => expect(result.current.reviews.find(r => r.id === 'b')?.rating).toBe(3));
  });

  it('deleteReview remove e decrementa só se a API aceitar', async () => {
    post.mockResolvedValue(json({ restaurant: { rating: 4 } }));
    const { result } = renderHook(() => useRestaurantDetail('r1'));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    del.mockResolvedValueOnce(json({}, false));
    let ok = true;
    await act(async () => { ok = await result.current.deleteReview('a'); });
    expect(ok).toBe(false);
    expect(result.current.reviewCount).toBe(1);

    del.mockResolvedValueOnce(json({}));
    stored = [];
    await act(async () => { ok = await result.current.deleteReview('a'); });
    expect(ok).toBe(true);
    await waitFor(() => expect(result.current.reviewCount).toBe(0));
    expect(result.current.reviews).toEqual([]);
  });

  it('deleteRestaurant devolve o resultado do DELETE', async () => {
    const { result } = renderHook(() => useRestaurantDetail('r1'));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    del.mockResolvedValueOnce(json({}));
    let ok = false;
    await act(async () => { ok = await result.current.deleteRestaurant(); });
    expect(ok).toBe(true);
    expect(del).toHaveBeenCalledWith('/api/restaurants/r1');
    expect(get).toHaveBeenCalledTimes(2);
    expect(client.getQueryState(['viewer', 'u1', 'restaurant', 'r1'])?.isInvalidated).toBe(true);
  });

  it('shows a restaurant already seen at once and without a request', async () => {
    const first = renderHook(() => useRestaurantDetail('r1'));
    await waitFor(() => expect(first.result.current.status).toBe('ready'));
    first.unmount();
    get.mockClear();

    const second = renderHook(() => useRestaurantDetail('r1'));
    expect(second.result.current.status).toBe('ready');
    expect(second.result.current.reviews).toHaveLength(1);
    expect(get).not.toHaveBeenCalled();
  });

  it('keeps the known reviews when refreshing them fails', async () => {
    const { result } = renderHook(() => useRestaurantDetail('r1'));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    get.mockImplementation(async (url: string) =>
      url.startsWith('/api/reviews') ? json({}, false) : json({ restaurant: { ...restaurant, name: 'Nova' } }));
    await act(async () => { await result.current.reload(); });
    await waitFor(() => expect(result.current.restaurant?.name).toBe('Nova'));
    expect(result.current.reviews).toHaveLength(1);
  });

  it('waits for the session before asking for data', () => {
    mockViewer = undefined;
    const { result } = renderHook(() => useRestaurantDetail('r1'));
    expect(result.current.status).toBe('loading');
    expect(get).not.toHaveBeenCalled();
  });
});
