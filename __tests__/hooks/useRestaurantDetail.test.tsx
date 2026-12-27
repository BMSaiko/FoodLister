import { renderHook as render, waitFor, act } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { useRestaurantDetail } from '@/hooks/restaurants/useRestaurantDetail';
import { createTestClient, withClient } from '../helpers/queryWrapper';

const get = jest.fn();
const post = jest.fn();
const del = jest.fn();

jest.mock('@/hooks/auth/usePublicApiClient', () => ({
  usePublicApiClient: () => ({ post, del }),
}));
jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => mockViewer }));
jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), {
    success: jest.fn(),
    error: jest.fn(),
    isActive: jest.fn(() => false),
    update: jest.fn(),
    dismiss: jest.fn(),
  }),
}));

const toastMock = toast as unknown as jest.Mock;

let mockViewer: string | undefined;
let stored: ReturnType<typeof review>[];
let client: QueryClient;
let deleteReply: () => unknown;
const renderHook = <T,>(hook: () => T) => render(hook, { wrapper: withClient(client) });

const json = (data: unknown, ok = true, status = ok ? 200 : 500) => ({ ok, status, json: async () => data, text: async () => '' });
const restaurant = { id: 'r1', name: 'Tasca', rating: 4, lists: [{ id: 'l1' }], cuisine_types: [{ id: 'c1' }] };
const review = (id: string) => ({ id, user_id: 'u1', user: {}, rating: 5 });

async function settle() {
  await act(async () => {
    for (let i = 0; i < 50; i++) await Promise.resolve();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  toastMock.isActive.mockReturnValue(false);
  mockViewer = 'u1';
  stored = [review('a')];
  deleteReply = () => json({});
  client = createTestClient();
  global.fetch = get as unknown as typeof fetch;
  get.mockImplementation(async (url: string, options: { method?: string } = {}) => {
    const method = options?.method ?? 'GET';
    if (method === 'DELETE') return deleteReply();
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

  it('deleteReview: o toque remove a avaliação antes da resposta e pede o rating', async () => {
    let resolveDelete!: (value: unknown) => void;
    deleteReply = () => new Promise(resolve => { resolveDelete = resolve; });
    post.mockResolvedValue(json({ restaurant: { rating: 4 } }));
    const { result } = renderHook(() => useRestaurantDetail('r1'));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    act(() => { result.current.deleteReview('a'); });
    await waitFor(() => expect(result.current.reviews).toEqual([]));

    stored = [];
    await act(async () => { resolveDelete(json({})); });
    await settle();
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/restaurants/r1/rating', {}));
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('deleteReview: 500 repõe a avaliação e avisa uma vez com retry', async () => {
    deleteReply = () => json({}, false, 500);
    const { result } = renderHook(() => useRestaurantDetail('r1'));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    await act(async () => { result.current.deleteReview('a'); });
    await settle();
    await waitFor(() => expect(result.current.reviews.map(entry => entry.id)).toEqual(['a']));
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:delete-review:review:a');
    expect(toastMock.mock.calls[0][0].props.retryable).toBe(true);
  });

  it('deleteReview: 404 conta como eliminado sem pedir o rating', async () => {
    deleteReply = () => json({}, false, 404);
    post.mockResolvedValue(json({ restaurant: { rating: 4 } }));
    const { result } = renderHook(() => useRestaurantDetail('r1'));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    stored = [];
    await act(async () => { result.current.deleteReview('a'); });
    await settle();
    await waitFor(() => expect(result.current.reviews).toEqual([]));
    expect(post).not.toHaveBeenCalled();
    expect(toastMock).not.toHaveBeenCalled();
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
