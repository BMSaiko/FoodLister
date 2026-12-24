import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { normalizeMeal, type AgendaMeal } from '@/libs/meals/agenda';
import { fetchJson } from '@/libs/query/fetcher';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';

interface MealsResponse {
  meals?: unknown[];
  data?: unknown[];
}

const NO_MEALS: AgendaMeal[] = [];

export function useMeals() {
  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;

  const { data, error, isFetching, refetch } = useQuery({
    queryKey: queryKeys.viewer(viewer, 'meals'),
    enabled: viewer !== ANONYMOUS_VIEWER,
    queryFn: async ({ signal }) => {
      const body = await fetchJson<MealsResponse>('/api/meals/scheduled?type=all&limit=50', { signal });
      return (body.meals || body.data || []).map(meal => normalizeMeal(meal, viewer));
    },
  });

  const reload = useCallback(() => {
    void refetch();
  }, [refetch]);

  return {
    viewerId,
    meals: data ?? NO_MEALS,
    loading: !data && (!error || isFetching),
    error: Boolean(error) && !data,
    reload,
  };
}
