import { useCallback, useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { fetchJson } from '@/libs/query/fetcher';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';
import type { ListActivityWithUser } from '@/libs/types';

interface UseListActivitiesReturn {
  activities: ListActivityWithUser[];
  total: number;
  isLoading: boolean;
  error: string | null;
  hasMore: boolean;
  loadMore: () => void;
  refetch: () => Promise<unknown>;
}

interface ActivitiesPage {
  activities?: ListActivityWithUser[];
  total?: number;
}

const PAGE_SIZE = 20;

export function useListActivities(listId: string): UseListActivitiesReturn {
  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;

  const { data, error, isFetchingNextPage, fetchNextPage, refetch } = useInfiniteQuery({
    queryKey: queryKeys.viewer(viewer, 'list', listId, 'activities'),
    enabled: Boolean(listId) && viewerId !== undefined,
    initialPageParam: 0,
    queryFn: ({ signal, pageParam }) => fetchJson<ActivitiesPage>(
      `/api/lists/${listId}/activities?limit=${PAGE_SIZE}&offset=${pageParam}`,
      { signal },
    ),
    getNextPageParam: (last, _pages, offset) => (
      offset + PAGE_SIZE < (last.total ?? 0) ? offset + PAGE_SIZE : undefined
    ),
  });

  const activities = useMemo(() => {
    const byId = new Map<string, ListActivityWithUser>();
    data?.pages.forEach(page => page.activities?.forEach(activity => byId.set(activity.id, activity)));
    return [...byId.values()];
  }, [data]);
  const total = data?.pages.at(-1)?.total ?? 0;

  const loadMore = useCallback(() => {
    void fetchNextPage();
  }, [fetchNextPage]);

  return {
    activities,
    total,
    isLoading: isFetchingNextPage || (!data && !error),
    error: error && !data ? error.message : null,
    hasMore: activities.length < total,
    loadMore,
    refetch,
  };
}
