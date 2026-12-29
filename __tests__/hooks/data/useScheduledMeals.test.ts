import { renderHook, act, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import { useScheduledMeals } from '@/hooks/data/useScheduledMeals';
import { ACTION_TIMEOUT_MS } from '@/libs/query/optimistic';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'user-123' }));
jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});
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

const mockFetch = jest.fn();
global.fetch = mockFetch;

const mockMeals = [
  {
    id: 'meal-1',
    restaurantId: 'rest-1',
    organizerId: 'user-123',
    mealDate: '2025-01-15',
    mealTime: '19:00',
    mealType: 'jantar',
    durationMinutes: 120,
    googleCalendarLink: 'https://calendar.google.com/event?id=1',
    createdAt: '2025-01-01T00:00:00Z',
    restaurant: {
      id: 'rest-1',
      name: 'Restaurant A',
      location: 'Lisbon',
      description: 'Great food',
      image: null,
    },
    organizer: {
      userId: 'user-123',
      displayName: 'Test User',
      avatarUrl: null,
      userIdCode: 'USR-001',
    },
    participants: [],
    isOrganizer: true,
    participantStatus: null,
  },
];

console.error = jest.fn();

async function settle() {
  await act(async () => {
    for (let i = 0; i < 50; i++) await Promise.resolve();
  });
}

describe('useScheduledMeals', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = mockFetch;
    toastMock.isActive.mockReturnValue(false);
  });

  it('starts with loading false and empty meals', () => {
    const { result } = renderHook(() => useScheduledMeals({ enabled: false }), { wrapper: withClient(createTestClient()) });
    expect(result.current.meals).toEqual([]);
    expect(result.current.loading).toBe(false);
  });

  it('fetches meals on mount when enabled', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        data: mockMeals,
        total: 1,
        page: 1,
        limit: 20,
        hasMore: false,
      }),
    });

    const { result } = renderHook(() => useScheduledMeals({ enabled: true }), { wrapper: withClient(createTestClient()) });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.meals).toHaveLength(1);
    expect(result.current.meals[0].id).toBe('meal-1');
    expect(result.current.total).toBe(1);
    expect(result.current.hasMore).toBe(false);
  });

  it('handles fetch error', async () => {
    mockFetch.mockRejectedValueOnce(new Error('Network error'));

    const { result } = renderHook(() => useScheduledMeals({ enabled: true }), { wrapper: withClient(createTestClient()) });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBe('Erro ao carregar refeições agendadas');
  });

  it('does not fetch when disabled', () => {
    const { result } = renderHook(() => useScheduledMeals({ enabled: false }), { wrapper: withClient(createTestClient()) });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('filter by type organized', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        data: mockMeals,
        total: 1,
        page: 1,
        limit: 20,
        hasMore: false,
      }),
    });

    const { result } = renderHook(() => useScheduledMeals({ enabled: true, type: 'organized' }), { wrapper: withClient(createTestClient()) });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('type=organized'),
      expect.anything()
    );
  });

  it('filter by type participating', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        data: [],
        total: 0,
        page: 1,
        limit: 20,
        hasMore: false,
      }),
    });

    const { result } = renderHook(() => useScheduledMeals({ enabled: true, type: 'participating' }), { wrapper: withClient(createTestClient()) });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('type=participating'),
      expect.anything()
    );
  });

  it('loadMore fetches next page', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        data: mockMeals,
        total: 2,
        page: 1,
        limit: 1,
        hasMore: true,
      }),
    });

    const { result } = renderHook(() => useScheduledMeals({ enabled: true }), { wrapper: withClient(createTestClient()) });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.hasMore).toBe(true);

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        data: [{ ...mockMeals[0], id: 'meal-2' }],
        total: 2,
        page: 2,
        limit: 1,
        hasMore: false,
      }),
    });

    act(() => {
      result.current.loadMore();
    });

    await waitFor(() => {
      expect(result.current.meals).toHaveLength(2);
    });
  });

  it('does not loadMore when already loading', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        data: mockMeals,
        total: 2,
        page: 1,
        limit: 1,
        hasMore: true,
      }),
    });

    const { result } = renderHook(() => useScheduledMeals({ enabled: true }), { wrapper: withClient(createTestClient()) });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    mockFetch.mockImplementationOnce(() => new Promise(() => {}));
    act(() => {
      result.current.loadMore();
    });

    const callCountBefore = mockFetch.mock.calls.length;
    act(() => {
      result.current.loadMore();
    });

    expect(mockFetch.mock.calls.length).toBe(callCountBefore);
  });

  it('scheduleMeal posts to API and refreshes', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        data: mockMeals,
        total: 1,
        page: 1,
        limit: 20,
        hasMore: false,
      }),
    });

    const { result } = renderHook(() => useScheduledMeals({ enabled: true }), { wrapper: withClient(createTestClient()) });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        data: { id: 'meal-new' },
      }),
    });

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        data: mockMeals,
        total: 1,
        page: 1,
        limit: 20,
        hasMore: false,
      }),
    });

    let scheduleResult: any;
    await act(async () => {
      scheduleResult = await result.current.scheduleMeal({
        restaurantId: 'rest-1',
        mealDate: '2025-01-20',
        mealTime: '19:00',
        mealType: 'jantar',
        durationMinutes: 120,
      });
    });

    expect(scheduleResult).toBeDefined();
  });

  it('addParticipants posts to API and updates state', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        data: mockMeals,
        total: 1,
        page: 1,
        limit: 20,
        hasMore: false,
      }),
    });

    const { result } = renderHook(() => useScheduledMeals({ enabled: true }), { wrapper: withClient(createTestClient()) });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        data: [{ id: 'part-1', userId: 'user-456', status: 'pending', profile: null }],
      }),
    });

    await act(async () => {
      await result.current.addParticipants('meal-1', ['user-456']);
    });

    await waitFor(() => expect(result.current.meals[0].participants).toHaveLength(1));
  });

  const rsvpMeal = () => ({
    ...mockMeals[0],
    participants: [
      { id: 'part-1', userId: 'user-123', status: 'pending', profile: null },
      { id: 'part-2', userId: 'user-456', status: 'pending', profile: null },
    ],
    participantStatus: 'pending',
  });

  function setupRsvp(patch: (body: { mealId: string; status: string }, commit: () => void) => any) {
    let serverMeals = [rsvpMeal()];
    const fetchMock = jest.fn((url: string, opts: any = {}) => {
      const method = opts?.method ?? 'GET';
      if (method === 'GET') return Promise.resolve(page(serverMeals));
      if (method === 'PATCH') {
        const body = JSON.parse(opts.body ?? '{}');
        return Promise.resolve(patch(body, () => {
          serverMeals = serverMeals.map(meal => meal.id === body.mealId
            ? {
                ...meal,
                participantStatus: body.status,
                participants: meal.participants.map(p => (p.userId === 'user-123' ? { ...p, status: body.status } : p)),
              }
            : meal);
        }));
      }
      return Promise.resolve(page([]));
    });
    (global as any).fetch = fetchMock;
    const client = createTestClient();
    const { result } = renderHook(() => useScheduledMeals({ enabled: true }), { wrapper: withClient(client) });
    return { client, result, fetchMock };
  }

  const okPatch = () => ({ ok: true, status: 200, json: async () => ({ data: { user_id: 'user-123' } }) });

  it('marca a presença no instante do toque e envia o PATCH', async () => {
    let resolvePatch!: () => void;
    const gate = new Promise<void>(resolve => { resolvePatch = resolve; });
    const { result, fetchMock } = setupRsvp((_body, commit) => {
      commit();
      return gate.then(okPatch);
    });
    await waitFor(() => expect(result.current.meals).toHaveLength(1));
    act(() => {
      result.current.updateParticipantStatus('meal-1', 'accepted');
    });
    await settle();
    expect(result.current.meals[0].participantStatus).toBe('accepted');
    expect(result.current.meals[0].participants.map(p => p.status)).toEqual(['accepted', 'pending']);
    const patch = fetchMock.mock.calls.find(([, opts]: any) => opts?.method === 'PATCH');
    expect(JSON.parse(patch![1].body)).toEqual({ mealId: 'meal-1', status: 'accepted' });
    act(() => { resolvePatch(); });
    await settle();
    expect(result.current.meals[0].participantStatus).toBe('accepted');
  });

  it('500 ao aceitar repõe o estado anterior e avisa uma vez', async () => {
    const { result } = setupRsvp(() => ({ ok: false, status: 500, json: async () => ({ error: 'no' }) }));
    await waitFor(() => expect(result.current.meals).toHaveLength(1));
    act(() => {
      result.current.updateParticipantStatus('meal-1', 'accepted');
    });
    await settle();
    expect(result.current.meals[0].participantStatus).toBe('pending');
    expect(result.current.meals[0].participants.map(p => p.status)).toEqual(['pending', 'pending']);
    expect(toastMock).toHaveBeenCalledTimes(1);
    const [content, options] = toastMock.mock.calls[0];
    expect(options.toastId).toBe('action:meal-rsvp:meal:meal-1');
    expect(options.autoClose).toBe(false);
    expect(typeof content.props.onRetry).toBe('function');
  });

  it('sem rede ao recusar repõe o estado e avisa', async () => {
    const { result } = setupRsvp(() => Promise.reject(new TypeError('Failed to fetch')));
    await waitFor(() => expect(result.current.meals).toHaveLength(1));
    act(() => {
      result.current.updateParticipantStatus('meal-1', 'declined');
    });
    await settle();
    expect(result.current.meals[0].participantStatus).toBe('pending');
    expect(result.current.meals[0].participants.map(p => p.status)).toEqual(['pending', 'pending']);
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:meal-rsvp:meal:meal-1');
  });

  it('a resposta que nunca chega reverte e a repetição funciona', async () => {
    jest.useFakeTimers();
    try {
      let patches = 0;
      const { result } = setupRsvp((_body, commit) => {
        patches += 1;
        if (patches === 1) return new Promise(() => {});
        commit();
        return okPatch();
      });
      await settle();
      act(() => {
        result.current.updateParticipantStatus('meal-1', 'accepted');
      });
      await settle();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(ACTION_TIMEOUT_MS);
      });
      expect(result.current.meals[0].participantStatus).toBe('pending');
      expect(toastMock).toHaveBeenCalledTimes(1);
      const content = toastMock.mock.calls[0][0];
      act(() => {
        content.props.onRetry();
      });
      await settle();
      expect(result.current.meals[0].participantStatus).toBe('accepted');
      expect(toastMock.dismiss).toHaveBeenCalledWith('action:meal-rsvp:meal:meal-1');
    } finally {
      jest.useRealTimers();
    }
  });

  it('searchUsers fetches users', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({
        data: [{ id: 'user-1', name: 'Test', profileImage: null, userIdCode: 'USR-001', location: null, bio: null, publicProfile: true, totalReviews: 0, totalLists: 0, createdAt: '2024-01-01' }],
      }),
    });

    const { result } = renderHook(() => useScheduledMeals({ enabled: false }), { wrapper: withClient(createTestClient()) });

    let searchResult: any;
    await act(async () => {
      searchResult = await result.current.searchUsers('test');
    });

    expect(searchResult).toHaveLength(1);
    expect(mockFetch).toHaveBeenCalledWith('/api/users/search?q=test');
  });

  it('searchUsers returns empty for empty query', async () => {
    const { result } = renderHook(() => useScheduledMeals({ enabled: false }), { wrapper: withClient(createTestClient()) });

    let searchResult: any;
    await act(async () => {
      searchResult = await result.current.searchUsers('');
    });

    expect(searchResult).toEqual([]);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('downloadIcs opens new window', () => {
    const mockOpen = jest.fn();
    global.open = mockOpen;

    const { result } = renderHook(() => useScheduledMeals({ enabled: false }), { wrapper: withClient(createTestClient()) });

    act(() => {
      result.current.downloadIcs('meal-1');
    });

    expect(mockOpen).toHaveBeenCalledWith('/api/meals/meal-1/ics?lang=pt', '_blank');
  });

  const page = (data: unknown[], extra = {}) => ({
    ok: true, status: 200, json: async () => ({ data, total: data.length, hasMore: false, ...extra }),
  });

  it('comes back from the cache without a loading state or a request', async () => {
    mockFetch.mockResolvedValueOnce(page(mockMeals));
    const wrapper = withClient(createTestClient());
    const first = renderHook(() => useScheduledMeals({ enabled: true }), { wrapper });
    await waitFor(() => expect(first.result.current.meals).toHaveLength(1));
    first.unmount();
    const { result } = renderHook(() => useScheduledMeals({ enabled: true }), { wrapper });
    expect(result.current.meals).toHaveLength(1);
    expect(result.current.loading).toBe(false);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('keeps the meals on screen while a new filter loads, but not for another user', async () => {
    mockFetch.mockResolvedValueOnce(page(mockMeals)).mockReturnValue(new Promise(() => {}));
    const { result, rerender } = renderHook(
      (options: { searchQuery?: string; userId?: string }) => useScheduledMeals(options),
      { wrapper: withClient(createTestClient()), initialProps: {} },
    );
    await waitFor(() => expect(result.current.meals).toHaveLength(1));
    rerender({ searchQuery: 'tasca' });
    expect(result.current.meals).toHaveLength(1);
    expect(result.current.loading).toBe(true);
    rerender({ userId: 'someone-else' });
    expect(result.current.meals).toEqual([]);
    expect(result.current.loading).toBe(true);
    mockFetch.mockReset();
  });
});
