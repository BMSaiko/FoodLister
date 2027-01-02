'use client';

import { useCallback, useEffect, useMemo } from 'react';
import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { fetchJson, HttpError } from '@/libs/query/fetcher';
import { invalidateAfter } from '@/libs/query/invalidate';
import { queryKeys } from '@/libs/query/keys';
import { useOptimisticAction } from '@/libs/query/optimistic';
import { useProfileViewer } from '@/hooks/users/useProfileViewer';
import { useLanguage } from '@/contexts/LanguageContext';

export interface ScheduledMeal {
  id: string;
  restaurantId: string;
  organizerId: string;
  mealDate: string;
  mealTime: string;
  mealType: string;
  durationMinutes: number;
  googleCalendarLink: string;
  createdAt: string;
  restaurant: {
    id: string;
    name: string;
    location: string | null;
    description: string | null;
    image: string | null;
  } | null;
  organizer: {
    userId: string;
    displayName: string | null;
    avatarUrl: string | null;
    userIdCode: string | null;
  } | null;
  participants: Array<{
    id: string;
    userId: string;
    status: 'pending' | 'accepted' | 'declined';
    profile: {
      userId: string;
      displayName: string | null;
      avatarUrl: string | null;
      userIdCode: string | null;
    } | null;
  }>;
  isOrganizer: boolean;
  participantStatus: string | null;
}

export interface UserSearchResult {
  id: string;
  name: string | null;
  profileImage: string | null;
  userIdCode: string | null;
  location: string | null;
  bio: string | null;
  publicProfile: boolean;
  totalReviews: number;
  totalLists: number;
  createdAt: string;
}

interface MealsPage {
  data: ScheduledMeal[];
  total: number;
  hasMore: boolean;
}

const LOAD_ERROR = 'Erro ao carregar refeições agendadas';

interface UseScheduledMealsOptions {
  type?: 'all' | 'organized' | 'participating';
  enabled?: boolean;
  userId?: string; // Optional: fetch meals for a specific user profile
  searchQuery?: string;
  dateFrom?: string;
  dateTo?: string;
  mealType?: string;
  restaurantName?: string;
}

export function useScheduledMeals(options: UseScheduledMealsOptions = {}) {
  const {
    type = 'all',
    enabled = true,
    userId,
    searchQuery = '',
    dateFrom = '',
    dateTo = '',
    mealType = '',
    restaurantName = ''
  } = options;

  const { t, lang } = useLanguage();

  const client = useQueryClient();
  const { viewer, ready, signedOut } = useProfileViewer();
  const filters = { type, userId, searchQuery, dateFrom, dateTo, mealType, restaurantName };
  const queryKey = queryKeys.viewer(viewer, 'profile-meals', 'list', filters);

  const {
    data, error, isFetching, isFetchingNextPage, isPlaceholderData, hasNextPage, fetchNextPage,
  } = useInfiniteQuery({
    queryKey,
    enabled: enabled && ready,
    initialPageParam: 1,
    queryFn: ({ signal, pageParam }) => {
      const params = new URLSearchParams({ type, page: String(pageParam), limit: '20' });
      if (userId) params.set('userId', userId);
      if (searchQuery) params.set('search', searchQuery);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      if (mealType) params.set('mealType', mealType);
      if (restaurantName) params.set('restaurantName', restaurantName);
      return fetchJson<MealsPage>(`/api/meals/scheduled?${params.toString()}`, { signal });
    },
    getNextPageParam: (last, _pages, page) => (last.hasMore ? page + 1 : undefined),
    placeholderData: (previous, previousQuery) => {
      const key = previousQuery?.queryKey;
      const before = key?.[4] as Partial<typeof filters> | undefined;
      const sameOwner = key?.[1] === viewer && before?.userId === userId && before?.type === type;
      return sameOwner ? previous : undefined;
    },
  });

  const meals = useMemo(() => {
    const byId = new Map<string, ScheduledMeal>();
    data?.pages.forEach(page => page.data.forEach(meal => byId.set(meal.id, meal)));
    return [...byId.values()];
  }, [data]);

  const failure = isFetching ? null : error;
  useEffect(() => {
    if (!failure) return;
    console.error('Error fetching scheduled meals:', failure);
    toast.error(t(LOAD_ERROR));
  }, [failure, t]);

  const refreshMeals = useCallback(
    () => invalidateAfter(client, 'meal'),
    [client],
  );

  const updateMeal = useCallback((mealId: string, change: (meal: ScheduledMeal) => ScheduledMeal) => {
    client.setQueriesData<InfiniteData<MealsPage>>(
      { queryKey: queryKeys.viewer(viewer, 'profile-meals', 'list') },
      current => current && {
        ...current,
        pages: current.pages.map(page => ({
          ...page,
          data: page.data.map(meal => (meal.id === mealId ? change(meal) : meal)),
        })),
      },
    );
    void invalidateAfter(client, 'meal');
  }, [client, viewer]);

  // Schedule a new meal
  const scheduleMeal = useCallback(async (data: {
    restaurantId: string;
    mealDate: string;
    mealTime: string;
    mealType: string;
    durationMinutes: number;
    participantUserIds?: string[];
  }) => {
    try {
      const response = await fetch('/api/meals/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to schedule meal');
      }

      toast.success(t('Refeição agendada com sucesso!'));

      void refreshMeals();

      return result.data;
    } catch (err: any) {
      console.error('Error scheduling meal:', err);
      toast.error(err.message || t('Erro ao agendar refeição'));
      throw err;
    }
  }, [refreshMeals, t]);

  // Add participants to a meal
  const addParticipants = useCallback(async (mealId: string, userIds: string[]) => {
    try {
      const response = await fetch('/api/meals/participants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mealId, userIds })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to add participants');
      }

      toast.success(t('Participantes adicionados com sucesso!'));

      updateMeal(mealId, meal => ({ ...meal, participants: [...meal.participants, ...result.data] }));

      return result.data;
    } catch (err: any) {
      console.error('Error adding participants:', err);
      toast.error(err.message || t('Erro ao adicionar participantes'));
      throw err;
    }
  }, [updateMeal, t]);

  // Update participant status (optimistic: the tap marks the answer, failure reverts it)
  const { mutate: answerParticipant } = useOptimisticAction<
    { mealId: string; status: 'accepted' | 'declined' },
    { participantStatus: ScheduledMeal['participantStatus']; participants: ScheduledMeal['participants'] } | undefined
  >({
    mutationFn: async ({ mealId, status }, signal) => {
      const response = await fetch('/api/meals/participants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mealId, status }),
        signal,
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new HttpError(response.status, typeof body?.error === 'string' ? body.error : undefined);
      }
    },
    apply: (cacheClient, { mealId, status }) => {
      const key = queryKeys.viewer(viewer, 'profile-meals', 'list');
      let previous: { participantStatus: ScheduledMeal['participantStatus']; participants: ScheduledMeal['participants'] } | undefined;
      for (const [, pageData] of cacheClient.getQueriesData<InfiniteData<MealsPage>>({ queryKey: key })) {
        for (const page of pageData?.pages ?? []) {
          const meal = page.data.find(entry => entry.id === mealId);
          if (meal) {
            previous = { participantStatus: meal.participantStatus, participants: meal.participants };
            break;
          }
        }
        if (previous) break;
      }
      if (!previous) return undefined;
      cacheClient.setQueriesData<InfiniteData<MealsPage>>({ queryKey: key }, current => current && {
        ...current,
        pages: current.pages.map(page => ({
          ...page,
          data: page.data.map(meal => meal.id === mealId
            ? {
                ...meal,
                participantStatus: status,
                participants: meal.participants.map(p => (p.userId === viewer ? { ...p, status } : p)),
              }
            : meal),
        })),
      });
      return previous;
    },
    revert: (cacheClient, { mealId }, previous) => {
      if (!previous) return;
      const key = queryKeys.viewer(viewer, 'profile-meals', 'list');
      cacheClient.setQueriesData<InfiniteData<MealsPage>>({ queryKey: key }, current => current && {
        ...current,
        pages: current.pages.map(page => ({
          ...page,
          data: page.data.map(meal => meal.id === mealId
            ? { ...meal, participantStatus: previous.participantStatus, participants: previous.participants }
            : meal),
        })),
      });
    },
    event: 'meal',
    scope: [queryKeys.viewer(viewer, 'profile-meals', 'list')],
    action: 'meal-rsvp',
    queueOffline: ({ mealId, status }) => [{ type: 'meal-answer', ids: [mealId], desired: status }],
    resourceKey: ({ mealId }) => `meal:${mealId}`,
  });

  const updateParticipantStatus = useCallback((mealId: string, status: 'accepted' | 'declined') => {
    answerParticipant({ mealId, status });
  }, [answerParticipant]);

  // Search users for adding participants
  const searchUsers = useCallback(async (query: string): Promise<UserSearchResult[]> => {
    if (!query.trim()) return [];

    try {
      const response = await fetch(`/api/users/search?q=${encodeURIComponent(query)}`);
      
      if (!response.ok) {
        throw new Error('Failed to search users');
      }

      const result = await response.json();
      return result.data || [];
    } catch (err) {
      console.error('Error searching users:', err);
      return [];
    }
  }, []);

  // Download ICS file for a meal
  const downloadIcs = useCallback((mealId: string) => {
    window.open(`/api/meals/${mealId}/ics?lang=${lang}`, '_blank');
  }, [lang]);

  const loadMore = () => {
    if (!hasNextPage) return;
    const loadingPage = client.getQueryState(queryKey)?.fetchMeta?.fetchMore !== undefined;
    void fetchNextPage({ cancelRefetch: !loadingPage });
  };

  return {
    meals,
    loading: enabled && !signedOut && ((!data && (!error || isFetching)) || isFetchingNextPage || isPlaceholderData),
    error: failure ? t(LOAD_ERROR) : null,
    hasMore: hasNextPage,
    total: data?.pages.at(-1)?.total ?? 0,
    scheduleMeal,
    addParticipants,
    updateParticipantStatus,
    searchUsers,
    downloadIcs,
    loadMore
  };
}
