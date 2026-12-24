import { useCallback, useEffect, useState } from 'react';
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
    return data?.find(meal => meal.id === id) ?? null;
  }
}

export function useMeal(id: string) {
  const client = useQueryClient();
  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;
  const [removed, setRemoved] = useState(false);

  const { data, error } = useQuery({
    queryKey: queryKeys.viewer(viewer, 'meal', id),
    enabled: Boolean(id) && viewerId !== undefined && !removed,
    queryFn: ({ signal }) => fetchMeal(id, signal),
  });

  const update = useCallback(async (change: (current: MealDetail) => MealDetail) => {
    const queryKey = queryKeys.viewer(viewer, 'meal', id);
    await client.cancelQueries({ queryKey });
    client.setQueryData<MealDetail | null>(queryKey, current => current && change(current));
    void invalidateAfter(client, 'meal');
  }, [client, viewer, id]);

  const onAnswered = useCallback((status: MealAnswer) => update(current => ({
    ...current,
    participantStatus: status,
    participants: current.participants.map(participant =>
      participant.userId === viewer ? { ...participant, status } : participant
    ),
  })), [update, viewer]);

  const onEdited = useCallback((changes: Partial<MealDetail>) => update(current => ({ ...current, ...changes })), [update]);

  const onRemoved = useCallback(() => setRemoved(true), []);

  useEffect(() => {
    if (removed) void invalidateAfter(client, 'meal');
  }, [client, removed]);

  return { meal: data ?? null, loading: data === undefined && !error, onAnswered, onEdited, onRemoved };
}
