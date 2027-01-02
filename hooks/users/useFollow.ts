import { useCallback, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchJson, HttpError } from '@/libs/query/fetcher';
import { queryKeys } from '@/libs/query/keys';
import { useOptimisticAction } from '@/libs/query/optimistic';
import { DesiredStateQueue } from '@/libs/query/desiredState';
import { useProfileViewer } from './useProfileViewer';

export interface FollowState {
  following: boolean;
  followers: number;
}

interface FollowVars {
  profileId: string;
  following: boolean;
}

const NOT_FOLLOWING: FollowState = { following: false, followers: 0 };

export function useFollow(profileId: string | undefined, canFollow: boolean) {
  const client = useQueryClient();
  const { viewer } = useProfileViewer();
  const queue = useRef(new DesiredStateQueue<boolean>());
  const followKey = queryKeys.viewer(viewer, 'follow', profileId);

  const { mutate, isPending } = useOptimisticAction<FollowVars, FollowState | undefined>({
    mutationFn: async ({ profileId: id, following: target }, signal) => {
      await queue.current.run(`user:${id}`, target, async intent => {
        const res = await fetch(`/api/users/${id}/follow`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ following: intent }),
          signal,
        });
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new HttpError(res.status, typeof body?.error === 'string' ? body.error : undefined);
        }
        const state: FollowState = await res.json();
        client.setQueryData(followKey, state);
      });
    },
    apply: (cache, { following: target }) => {
      const previous = cache.getQueryData<FollowState>(followKey);
      cache.setQueryData<FollowState>(followKey, current => {
        const state = current as FollowState | undefined;
        const followers = state?.followers ?? 0;
        const following = state?.following ?? false;
        return {
          following: target,
          followers: following === target ? followers : Math.max(0, followers + (target ? 1 : -1)),
        };
      });
      return previous;
    },
    revert: (cache, _vars, previous) => {
      if (previous !== undefined) cache.setQueryData(followKey, previous);
    },
    event: 'follow',
    scope: [followKey],
    action: 'follow',
    queueOffline: ({ profileId: id, following: target }) => [{ type: 'follow', ids: [id], desired: target }],
    resourceKey: ({ profileId: id }) => `user:${id}`,
  });

  const { data } = useQuery({
    queryKey: followKey,
    enabled: canFollow && Boolean(profileId) && !isPending,
    queryFn: ({ signal }) => fetchJson<FollowState>(`/api/users/${profileId}/follow`, { signal }),
  });
  const current = data ?? NOT_FOLLOWING;

  const toggle = useCallback(
    (following: boolean) => {
      if (!profileId) return;
      mutate({ profileId, following });
    },
    [mutate, profileId],
  );

  return { following: current.following, followers: current.followers || 0, toggling: isPending, toggle };
}