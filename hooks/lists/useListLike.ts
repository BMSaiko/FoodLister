import { useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { HttpError } from '@/libs/query/fetcher';
import { useOptimisticAction } from '@/libs/query/optimistic';
import { DesiredStateQueue } from '@/libs/query/desiredState';
import { useListPart } from './useListPart';

export interface LikeState {
  count: number;
  liked: boolean;
}

export interface LikeVars {
  listId: string;
  liked: boolean;
}

export function useListLike(listId: string, initialData?: LikeState) {
  const client = useQueryClient();
  const queue = useRef(new DesiredStateQueue<boolean>());
  const { data, queryKey } = useListPart<LikeState>(listId, 'like', initialData);

  const { mutate, isPending, preview, cancelPreview } = useOptimisticAction<LikeVars, LikeState | undefined>({
    mutationFn: async ({ listId: id, liked: target }, signal) => {
      await queue.current.run(`list:${id}`, target, async intent => {
        const res = await fetch(`/api/lists/${id}/like`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ liked: intent }),
          credentials: 'include',
          signal,
        });
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new HttpError(res.status, typeof body?.error === 'string' ? body.error : undefined);
        }
        const state: LikeState = await res.json();
        client.setQueryData(queryKey, state);
      });
    },
    apply: (cache, { liked: target }) => {
      const previous = cache.getQueryData<LikeState>(queryKey);
      cache.setQueryData<LikeState>(queryKey, current => {
        const state = current as LikeState | undefined;
        const count = state?.count ?? 0;
        return {
          liked: target,
          count: state?.liked === target ? count : Math.max(0, count + (target ? 1 : -1)),
        };
      });
      return previous;
    },
    revert: (cache, _vars, previous) => {
      if (previous !== undefined) cache.setQueryData(queryKey, previous);
    },
    event: 'list',
    scope: [queryKey],
    action: 'like',
    queueOffline: ({ listId: id, liked: target }) => [{ type: 'like', ids: [id], desired: target }],
    resourceKey: ({ listId: id }) => `list:${id}`,
  });

  const toggle = (variables?: LikeVars) => {
    mutate(variables ?? { listId, liked: !(data?.liked ?? false) });
  };

  const previewToggle = (variables?: LikeVars) => {
    preview(variables ?? { listId, liked: !(data?.liked ?? false) });
  };

  return { data, count: data?.count ?? 0, liked: data?.liked ?? false, toggle, previewToggle, cancelPreview, isPending };
}