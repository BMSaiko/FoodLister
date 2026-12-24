import { useQuery } from '@tanstack/react-query';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { fetchJson } from '@/libs/query/fetcher';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';

export interface MyProfile {
  display_name?: string;
  avatar_url?: string;
  isAdmin?: boolean;
}

export function useMyProfile(): MyProfile | null {
  const viewer = useViewerId() ?? ANONYMOUS_VIEWER;
  const { data } = useQuery({
    queryKey: queryKeys.viewer(viewer, 'profile', 'me'),
    queryFn: ({ signal }) => fetchJson<MyProfile>('/api/users/me', { signal }),
    enabled: viewer !== ANONYMOUS_VIEWER,
  });
  return data ?? null;
}
