import { useCallback, useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useApiClient } from '@/hooks/auth/useApiClient';
import { fetchJson } from '@/libs/query/fetcher';
import { queryKeys } from '@/libs/query/keys';
import { useProfileViewer } from './useProfileViewer';

const RESOURCES = { reviews: 'profile-reviews', lists: 'profile-lists' } as const;
const PAGE_SIZE = 12;

interface ProfilePage<T> {
  data: T[];
  total: number;
  hasMore: boolean;
}

export function useProfilePages<T extends { id: string }>(
  kind: keyof typeof RESOURCES,
  userId: string,
  firstPage: T[],
  firstTotal: number,
) {
  const { viewer } = useProfileViewer();
  const { get } = useApiClient();

  const { data, hasNextPage, isFetching, fetchNextPage } = useInfiniteQuery({
    queryKey: queryKeys.viewer(viewer, RESOURCES[kind], userId),
    enabled: false,
    initialPageParam: 2,
    queryFn: ({ signal, pageParam }) =>
      fetchJson<ProfilePage<T>>(`/api/users/${userId}/${kind}?page=${pageParam}&limit=${PAGE_SIZE}`, { signal, request: get }),
    getNextPageParam: (last, _pages, page) => (last.hasMore ? page + 1 : undefined),
  });

  const items = useMemo(() => {
    const byId = new Map<string, T>();
    [firstPage, ...(data?.pages.map(page => page.data) ?? [])].forEach(page =>
      page.forEach(item => {
        if (!byId.has(item.id)) byId.set(item.id, item);
      }),
    );
    return [...byId.values()];
  }, [firstPage, data]);

  const loadMore = useCallback(() => {
    void fetchNextPage();
  }, [fetchNextPage]);

  return {
    items,
    total: data?.pages.at(-1)?.total ?? firstTotal,
    hasMore: data ? hasNextPage : firstPage.length < firstTotal,
    loadingMore: isFetching,
    loadMore,
  };
}
