import { useQuery } from '@tanstack/react-query';
import { fetchJson } from '@/libs/query/fetcher';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';
import { useProfileViewer } from './useProfileViewer';

const ROLES = ['organized', 'participating'] as const;

export function useMealsCount() {
  const { viewer } = useProfileViewer();

  const { data } = useQuery({
    queryKey: queryKeys.viewer(viewer, 'profile-meals', 'count'),
    enabled: viewer !== ANONYMOUS_VIEWER,
    queryFn: async ({ signal }) => {
      const totals = await Promise.all(ROLES.map(role =>
        fetchJson<{ total?: number }>(`/api/meals/scheduled?type=${role}&page=1&limit=1`, { signal })
          .then(body => body.total || 0)
          .catch(failure => {
            if (signal.aborted) throw failure;
            return 0;
          }),
      ));
      return totals.reduce((sum, total) => sum + total, 0);
    },
  });

  return data ?? 0;
}
