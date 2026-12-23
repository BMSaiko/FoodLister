import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchJson } from '@/libs/query/fetcher';
import { invalidateAfter } from '@/libs/query/invalidate';
import { queryKeys } from '@/libs/query/keys';
import { useProfileViewer } from './useProfileViewer';

export interface FollowState {
  following: boolean;
  followers: number;
}

const NOT_FOLLOWING: FollowState = { following: false, followers: 0 };

export function useFollow(profileId: string | undefined, canFollow: boolean) {
  const client = useQueryClient();
  const { viewer } = useProfileViewer();
  const [toggling, setToggling] = useState(false);

  const { data } = useQuery({
    queryKey: queryKeys.viewer(viewer, 'follow', profileId),
    enabled: canFollow && Boolean(profileId) && !toggling,
    queryFn: ({ signal }) => fetchJson<FollowState>(`/api/users/${profileId}/follow`, { signal }),
  });
  const current = data ?? NOT_FOLLOWING;

  const toggle = useCallback(async (): Promise<FollowState> => {
    const queryKey = queryKeys.viewer(viewer, 'follow', profileId);
    setToggling(true);
    await client.cancelQueries({ queryKey, exact: true });
    const before = client.getQueryData<FollowState>(queryKey) ?? NOT_FOLLOWING;
    client.setQueryData<FollowState>(queryKey, {
      following: !before.following,
      followers: Math.max(0, before.followers + (before.following ? -1 : 1)),
    });
    try {
      const response = await fetch(`/api/users/${profileId}/follow`, { method: 'POST' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Erro');
      const after = { following: Boolean(body.following), followers: body.followers || 0 };
      client.setQueryData<FollowState>(queryKey, after);
      void invalidateAfter(client, 'follow');
      return after;
    } catch (failure) {
      client.setQueryData<FollowState>(queryKey, before);
      throw failure;
    } finally {
      setToggling(false);
    }
  }, [client, viewer, profileId]);

  return { following: current.following, followers: current.followers || 0, toggling, toggle };
}
