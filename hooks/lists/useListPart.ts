import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { fetchJson } from '@/libs/query/fetcher';
import { invalidateAfter } from '@/libs/query/invalidate';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';

export function useListPart<T>(listId: string, part: 'comments' | 'collaborators' | 'like', initialData?: T) {
  const client = useQueryClient();
  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;
  const queryKey = useMemo(
    () => queryKeys.viewer(viewer, 'list', listId, part),
    [viewer, listId, part],
  );

  const { data, error } = useQuery<T>({
    queryKey,
    enabled: Boolean(listId) && viewerId !== undefined,
    queryFn: ({ signal }) => fetchJson<T>(`/api/lists/${listId}/${part}`, { signal }),
    initialData,
  });

  const update = useCallback(async (change: (current: T | undefined) => T) => {
    await client.cancelQueries({ queryKey, exact: true });
    client.setQueryData<T>(queryKey, change);
    void invalidateAfter(client, 'list');
  }, [client, queryKey]);

  const reload = useCallback(() => invalidateAfter(client, 'list'), [client]);

  return { data, loading: !data && !error, update, reload, queryKey };
}