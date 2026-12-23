import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { fetchJson } from '@/libs/query/fetcher';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';

interface ListSummary {
  id: string;
  [field: string]: unknown;
}

const NO_LISTS: ListSummary[] = [];

export function useLists(search: string | null) {
  const client = useQueryClient();
  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;
  const term = search ?? '';

  const { data, error, isFetching, refetch } = useQuery({
    queryKey: queryKeys.viewer(viewer, 'lists', term),
    enabled: viewerId !== undefined,
    queryFn: async ({ signal }) => {
      const query = term ? `?search=${encodeURIComponent(term)}` : '';
      const { lists } = await fetchJson<{ lists?: ListSummary[] }>(`/api/lists${query}`, { signal });
      return lists ?? NO_LISTS;
    },
  });
  const [restored] = useState(data !== undefined);

  const removeList = useCallback((id: string) => {
    client.setQueriesData<ListSummary[]>(
      { queryKey: queryKeys.viewer(viewer, 'lists') },
      lists => lists?.filter(list => list.id !== id),
    );
  }, [client, viewer]);

  return {
    lists: data ?? NO_LISTS,
    loading: !data && (!error || isFetching),
    error: Boolean(error) && !data,
    restored,
    reload: refetch,
    removeList,
  };
}
