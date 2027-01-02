import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { keepOrder } from '@/hooks/restaurants/usePaginatedRestaurants';
import { STALE_TIME } from '@/libs/query/client';
import { fetchJson } from '@/libs/query/fetcher';
import { queryKeys } from '@/libs/query/keys';
import type { RestaurantWithDetails } from '@/libs/types';
import { shuffleArray } from '@/utils/random';

const QUERY_KEY = queryKeys.public('restaurants-map');
const TIMEOUT_MS = 30000;
const NO_RESTAURANTS: RestaurantWithDetails[] = [];

export function useAllRestaurants() {
  const client = useQueryClient();

  const { data, error, isPending, refetch: refetchQuery } = useQuery({
    queryKey: QUERY_KEY,
    staleTime: STALE_TIME.public,
    queryFn: async ({ signal }) => {
      const body = await fetchJson<{ restaurants?: RestaurantWithDetails[] }>(
        '/api/restaurants?limit=all&random=true',
        { signal, timeout: TIMEOUT_MS },
      );
      const items = Array.isArray(body.restaurants) ? body.restaurants : [];
      const previous = client.getQueryData<RestaurantWithDetails[]>(QUERY_KEY);
      return previous ? keepOrder(previous, items) : shuffleArray(items);
    },
  });

  const refetch = useCallback(() => {
    void refetchQuery();
  }, [refetchQuery]);

  return {
    restaurants: data ?? NO_RESTAURANTS,
    loading: isPending,
    error: error && !data ? error.message : null,
    refetch,
  };
}
