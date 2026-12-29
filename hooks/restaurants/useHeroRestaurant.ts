'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { RestaurantWithDetails } from '@/libs/types';
import { STALE_TIME } from '@/libs/query/client';
import { fetchJson } from '@/libs/query/fetcher';
import { queryKeys } from '@/libs/query/keys';
import { pickSeeded } from '@/utils/random';

interface HeroPick {
  page: number;
  restaurant: RestaurantWithDetails | null;
}

interface SingleRestaurantPage {
  restaurants?: RestaurantWithDetails[];
  pagination?: { total?: number };
}

export interface UseHeroRestaurantResult {
  hero: RestaurantWithDetails | null;
  isLoading: boolean;
}

export function useHeroRestaurant(): UseHeroRestaurantResult {
  const client = useQueryClient();
  const queryKey = queryKeys.public('hero');
  const { data, isPending } = useQuery({
    queryKey,
    staleTime: STALE_TIME.reference,
    queryFn: async ({ signal }): Promise<HeroPick> => {
      const load = (page: number) =>
        fetchJson<SingleRestaurantPage>(`/api/restaurants?page=${page}&limit=1`, { signal });
      const kept = client.getQueryData<HeroPick>(queryKey);
      if (kept?.restaurant) {
        const restaurant = (await load(kept.page)).restaurants?.[0];
        if (restaurant) return { page: kept.page, restaurant };
      }
      const first = await load(1);
      const total = first.pagination?.total ?? 0;
      const page = pickSeeded(Array.from({ length: total }, (_, index) => index + 1)) ?? 1;
      const body = page === 1 ? first : await load(page);
      return { page, restaurant: body.restaurants?.[0] ?? null };
    },
  });
  return { hero: data?.restaurant ?? null, isLoading: isPending };
}
