import { useQuery } from '@tanstack/react-query';
import { STALE_TIME } from '@/libs/query/client';
import { fetchJson } from '@/libs/query/fetcher';
import { queryKeys } from '@/libs/query/keys';
import type { RestaurantWithDetails } from '@/libs/types';

interface HomeStats {
  restaurants: number;
  users: number;
  reviews: number;
  avgRating: number;
  topRestaurants: Pick<
    RestaurantWithDetails,
    'id' | 'name' | 'rating' | 'review_count' | 'price_per_person' | 'location' | 'images' | 'display_image_index'
  >[];
}

export function useHomeStats() {
  const { data, isPending, refetch } = useQuery({
    queryKey: queryKeys.public('home-stats'),
    staleTime: STALE_TIME.public,
    queryFn: async ({ signal }) => {
      const body = await fetchJson<{ data?: HomeStats }>('/api/home/stats', { signal });
      if (!body.data) throw new Error('Home stats missing');
      return body.data;
    },
  });

  const status: 'ok' | 'loading' | 'error' = data ? 'ok' : isPending ? 'loading' : 'error';
  return { home: data ?? null, status, reload: refetch };
}
