import { useCallback, useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { fetchJson, HttpError } from '@/libs/query/fetcher';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';

export interface FeedItem {
  id: string;
  type: 'review' | 'list' | 'follow';
  actor: { name: string; avatar: string | null; user_id_code: string | null };
  targetName: string;
  link: string;
  images: string[];
  createdAt: string;
}

interface FeedPage {
  data: FeedItem[];
  hasMore?: boolean;
}

const PAGE_SIZE = 15;

const messageOf = (error: Error) => (error instanceof HttpError ? `API ${error.status}` : error.message);

export function useFeed() {
  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;

  const {
    data, error, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage, fetchNextPage, refetch,
  } = useInfiniteQuery({
    queryKey: queryKeys.viewer(viewer, 'feed'),
    enabled: viewerId !== undefined,
    retry: false,
    initialPageParam: 1,
    queryFn: ({ signal, pageParam }) => fetchJson<FeedPage>(`/api/feed?page=${pageParam}&limit=${PAGE_SIZE}`, { signal }),
    getNextPageParam: (last, _pages, page) => (last.hasMore ? page + 1 : undefined),
  });

  const items = useMemo(() => {
    const byId = new Map<string, FeedItem>();
    data?.pages.forEach(page => page.data.forEach(item => byId.set(item.id, item)));
    return [...byId.values()];
  }, [data]);

  const loadMore = useCallback(() => {
    void fetchNextPage();
  }, [fetchNextPage]);
  const reload = useCallback(() => {
    void refetch();
  }, [refetch]);

  return {
    items,
    loading: !data && (!error || isFetching),
    loadingMore: isFetchingNextPage,
    error: error && (!data || isFetchNextPageError) ? messageOf(error) : null,
    hasMore: hasNextPage,
    loadMore,
    reload,
  };
}
