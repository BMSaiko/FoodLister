import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@/hooks/auth/useApiClient';
import { fetchJson } from '@/libs/query/fetcher';
import { queryKeys } from '@/libs/query/keys';
import { useProfileViewer } from './useProfileViewer';
import type { UserProfile } from './useUserProfile';

export interface ProfileRestaurant {
  id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  location?: string;
  priceLevel?: number;
  rating?: number;
  createdAt: string;
  cuisine_types: string[];
  dietary_options: string[];
  features: string[];
}

export interface ProfileRestaurants {
  items: ProfileRestaurant[];
  complete: boolean;
}

interface RestaurantsResponse {
  data?: ProfileRestaurant[];
}

const NO_RESTAURANTS: ProfileRestaurant[] = [];

function uniqueById(restaurants: ProfileRestaurant[] = []) {
  const byId = new Map<string, ProfileRestaurant>();
  restaurants.forEach(restaurant => {
    if (restaurant?.id && !byId.has(restaurant.id)) byId.set(restaurant.id, restaurant);
  });
  return [...byId.values()];
}

export function useProfileRestaurants(userId: string) {
  const client = useQueryClient();
  const { viewer, ready, signedOut } = useProfileViewer();
  const { get } = useApiClient();
  const [loadingAll, setLoadingAll] = useState(false);

  const load = async (complete: boolean, signal?: AbortSignal): Promise<ProfileRestaurants> => {
    const range = complete ? 'loadAll=true' : 'page=1&limit=12';
    const body = await fetchJson<RestaurantsResponse>(`/api/users/${userId}/restaurants?${range}`, { signal, request: get });
    if (!Array.isArray(body.data)) throw new Error('Failed to fetch user restaurants');
    return { items: uniqueById(body.data), complete };
  };

  const queryKey = queryKeys.viewer(viewer, 'profile-restaurants', userId);
  const { data, error, isFetching, refetch } = useQuery({
    queryKey,
    enabled: ready && Boolean(userId),
    queryFn: ({ signal }) => load(client.getQueryData<ProfileRestaurants>(queryKey)?.complete ?? false, signal),
  });

  const loadAll = async () => {
    if (loadingAll || !ready) return;
    setLoadingAll(true);
    try {
      await client.cancelQueries({ queryKey, exact: true });
      await client.fetchQuery({
        queryKey,
        staleTime: 0,
        retry: false,
        queryFn: ({ signal }) => load(true, signal).catch(failure => {
          if (signal.aborted) throw failure;
          return load(false, signal);
        }),
      });
    } catch (failure) {
      console.error('Error loading user restaurants:', failure);
    } finally {
      setLoadingAll(false);
    }
  };

  const remove = useCallback(async (restaurantId: string) => {
    const listKey = queryKeys.viewer(viewer, 'profile-restaurants', userId);
    const profileKey = queryKeys.viewer(viewer, 'profile', userId);
    await Promise.all([
      client.cancelQueries({ queryKey: listKey, exact: true }),
      client.cancelQueries({ queryKey: profileKey, exact: true }),
    ]);
    client.setQueryData<ProfileRestaurants>(listKey, current => current && {
      ...current,
      items: current.items.filter(({ id }) => id !== restaurantId),
    });
    client.setQueryData<UserProfile>(profileKey, current => current?.stats && {
      ...current,
      stats: { ...current.stats, totalRestaurantsAdded: Math.max(0, current.stats.totalRestaurantsAdded - 1) },
    });
  }, [client, viewer, userId]);

  return {
    restaurants: data?.items ?? NO_RESTAURANTS,
    complete: data?.complete ?? false,
    loading: Boolean(userId) && !signedOut && !data && (!error || isFetching),
    loadingAll,
    error: error && !data ? error.message : null,
    loadAll,
    remove,
    refetch,
  };
}
