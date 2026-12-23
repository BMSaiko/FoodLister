import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { fetchJson, HttpError } from '@/libs/query/fetcher';
import { invalidateAfter } from '@/libs/query/invalidate';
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

export function useListDetail(id: string) {
  const client = useQueryClient();
  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;

  const { data, error } = useQuery<ListDetail>({
    queryKey: queryKeys.viewer(viewer, 'list', id),
    enabled: Boolean(id) && viewerId !== undefined,
    queryFn: async ({ signal }) => {
      const { list } = await fetchJson<{ list?: ListDetail }>(`/api/lists/${id}`, { signal });
      if (!list) throw new HttpError(404);
      return { ...list, restaurants: (list.restaurants ?? []).map(toListRestaurant) };
    },
  });

  const dropRestaurant = useCallback(async (restaurantId: string) => {
    const queryKey = queryKeys.viewer(viewer, 'list', id);
    await client.cancelQueries({ queryKey, exact: true });
    client.setQueryData<ListDetail>(queryKey, current => current && {
      ...current,
      restaurants: current.restaurants.filter(restaurant => restaurant.id !== restaurantId),
    });
    await invalidateAfter(client, 'list');
  }, [client, viewer, id]);

  return {
    list: data ?? null,
    restaurants: data?.restaurants ?? NO_RESTAURANTS,
    userRole: data?.userRole || 'none',
    loading: !data && !error,
    dropRestaurant,
  };
}
