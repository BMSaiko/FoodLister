import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { fetchJson, HttpError } from '@/libs/query/fetcher';
import { useOptimisticAction } from '@/libs/query/optimistic';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';

export interface ListRestaurant {
  id: string;
  name: string;
  description?: string;
  price_per_person?: number;
  rating?: number;
  location?: string;
  source_url?: string;
  creator?: string;
  menu_url?: string;
  menu_links?: string[];
  menu_images?: string[];
  phone_numbers?: string[];
  created_at: string;
  updated_at: string;
  creator_id?: string;
  creator_name?: string;
  cuisine_types: any[];
  review_count?: number;
  features: any[];
  dietary_options: any[];
  latitude?: number | null;
  longitude?: number | null;
  visited: boolean;
}

export interface ListDetail {
  id: string;
  name: string;
  description?: string;
  creator_id?: string;
  creator_name?: string;
  creator_user_code?: string | null;
  creator_display_name?: string | null;
  creator?: string;
  created_at: string;
  updated_at: string;
  is_public?: boolean;
  filters?: any;
  tags?: string[];
  userRole?: string;
  restaurants: ListRestaurant[];
}

const NO_RESTAURANTS: ListRestaurant[] = [];

export function toListRestaurant(row: any): ListRestaurant {
  return {
    ...row,
    features: row.restaurant_features?.map((entry: any) => entry.features) || [],
    dietary_options: row.restaurant_dietary_options?.map((entry: any) => entry.dietary_options) || [],
    cuisine_types: row.restaurant_cuisine_types?.map((entry: any) => entry.cuisine_types) || [],
    visited: row.visited ?? false,
  };
}

export type ListDetailStatus = 'loading' | 'ready' | 'notFound' | 'error';

function listStatus(data: ListDetail | undefined, error: unknown): ListDetailStatus {
  if (data) return 'ready';
  if (!error) return 'loading';
  return error instanceof HttpError && error.status === 404 ? 'notFound' : 'error';
}

export function useListDetail(id: string) {
  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;
  const queryKey = useMemo(() => queryKeys.viewer(viewer, 'list', id), [viewer, id]);

  const { data, error, refetch } = useQuery<ListDetail>({
    queryKey,
    enabled: Boolean(id) && viewerId !== undefined,
    queryFn: async ({ signal }) => {
      const { list } = await fetchJson<{ list?: ListDetail }>(`/api/lists/${id}`, { signal });
      if (!list) throw new HttpError(404);
      return { ...list, restaurants: (list.restaurants ?? []).map(toListRestaurant) };
    },
  });

  const { mutate: dropMutate } = useOptimisticAction<{ restaurantId: string }, { restaurant: ListRestaurant; index: number } | undefined>({
    mutationFn: async ({ restaurantId }, signal) => {
      const res = await fetch(`/api/lists/${id}/restaurants/${restaurantId}`, {
        method: 'DELETE',
        credentials: 'include',
        signal,
      });
      if (res.ok || res.status === 404) return;
      const body = await res.json().catch(() => null);
      throw new HttpError(res.status, typeof body?.error === 'string' ? body.error : undefined);
    },
    apply: (cacheClient, { restaurantId }) => {
      const current = cacheClient.getQueryData<ListDetail>(queryKey);
      const index = current?.restaurants.findIndex(restaurant => restaurant.id === restaurantId) ?? -1;
      if (!current || index === -1) return undefined;
      const restaurant = current.restaurants[index];
      cacheClient.setQueryData<ListDetail>(queryKey, cur => cur && {
        ...cur,
        restaurants: cur.restaurants.filter(restaurant => restaurant.id !== restaurantId),
      });
      return { restaurant, index };
    },
    revert: (cacheClient, _vars, context) => {
      if (!context) return;
      const { restaurant, index } = context;
      cacheClient.setQueryData<ListDetail>(queryKey, cur => {
        if (!cur || cur.restaurants.some(item => item.id === restaurant.id)) return cur;
        const restaurants = [...cur.restaurants];
        restaurants.splice(Math.min(index, restaurants.length), 0, restaurant);
        return { ...cur, restaurants };
      });
    },
    event: 'list',
    scope: [queryKey],
    action: 'remove-restaurant',
    queueOffline: ({ restaurantId }) => [{ type: 'list-item', ids: [id, restaurantId], desired: false }],
    resourceKey: ({ restaurantId }) => `restaurant:${restaurantId}`,
  });

  const dropRestaurant = useCallback((restaurantId: string) => {
    dropMutate({ restaurantId });
  }, [dropMutate]);

  const status = listStatus(data, error);
  return {
    list: data ?? null,
    restaurants: data?.restaurants ?? NO_RESTAURANTS,
    userRole: data?.userRole || 'none',
    status,
    loading: status === 'loading',
    dropRestaurant,
    reload: refetch,
  };
}
