import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { fetchJson, HttpError } from '@/libs/query/fetcher';
import { invalidateAfter } from '@/libs/query/invalidate';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';

export type MealAnswer = 'accepted' | 'declined';

export interface MealDetail {
  id: string;
  restaurantId: string;
  organizerId: string;
  mealDate: string;
  mealTime: string;
  mealType: string;
  durationMinutes: number;
  googleCalendarLink: string | null;
  createdAt: string;
  restaurant: {
    id: string;
    slug?: string | null;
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

async function fetchMeal(id: string, signal?: AbortSignal): Promise<MealDetail | null> {
  try {
    const body = await fetchJson<{ data?: MealDetail; meal?: MealDetail }>(`/api/meals/${id}`, { signal });
    return body.data ?? body.meal ?? null;
  } catch (failure) {
    if (!(failure instanceof HttpError)) throw failure;
    const { data } = await fetchJson<{ data?: MealDetail[] }>('/api/meals/scheduled', { signal });
    const found = data?.find(meal => meal.id === id);
    if (found) return found;
    if (failure.status === 404) return null;
    throw failure;
  }
}

export type MealStatus = 'loading' | 'ready' | 'notFound' | 'error';

function mealStatus(data: MealDetail | null | undefined, error: unknown): MealStatus {
  if (data) return 'ready';
  if (error) return error instanceof HttpError && [401, 403, 404].includes(error.status) ? 'notFound' : 'error';
  if (data === null) return 'notFound';
  return 'loading';
}

export function useMeal(id: string) {
  const client = useQueryClient();
  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;
  const queryKey = queryKeys.viewer(viewer, 'meal', id);

  const { data, error, refetch } = useQuery({
    queryKey,
    enabled: Boolean(id) && viewerId !== undefined,
    queryFn: ({ signal }) => fetchMeal(id, signal),
  });

  const update = useCallback(async (change: (current: MealDetail) => MealDetail) => {
    await client.cancelQueries({ queryKey });
    client.setQueryData<MealDetail | null>(queryKey, current => current && change(current));
    void invalidateAfter(client, 'meal');
  }, [client, queryKey]);

  const onEdited = useCallback((changes: Partial<MealDetail>) => update(current => ({ ...current, ...changes })), [update]);

  const status = mealStatus(data, error);
  return { meal: data ?? null, status, loading: status === 'loading', queryKey, onEdited, reload: refetch };
}
