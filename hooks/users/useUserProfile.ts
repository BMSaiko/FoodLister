import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@/hooks/auth/useApiClient';
import { fetchJson, HttpError } from '@/libs/query/fetcher';
import { queryKeys } from '@/libs/query/keys';
import { useProfileViewer } from './useProfileViewer';

export interface UserProfile {
  id: string;
  userIdCode: string;
  name: string;
  profileImage: string;
  location: string;
  bio: string;
  website: string;
  phoneNumber?: string;
  publicProfile: boolean;
  createdAt: string;
  updatedAt: string;
  stats?: {
    totalReviews: number;
    totalLists: number;
    totalRestaurantsAdded: number;
    totalFollowers?: number;
    joinedDate: string;
  };
  recentReviews?: any[];
  recentLists?: any[];
  accessLevel: 'OWNER' | 'PUBLIC' | 'PRIVATE' | null;
  isOwnProfile: boolean;
}

export function useUserProfile(userId: string) {
  const { viewer, ready, signedOut } = useProfileViewer();
  const { get } = useApiClient();

  const { data, error, isFetching, refetch } = useQuery({
    queryKey: queryKeys.viewer(viewer, 'profile', userId),
    enabled: ready && Boolean(userId),
    queryFn: ({ signal }) => fetchJson<UserProfile>(`/api/users/${userId}`, { signal, request: get }),
  });

  return {
    profile: data ?? null,
    loading: Boolean(userId) && !signedOut && !data && (!error || isFetching),
    error: error && !data ? error.message : null,
    notFound: !data && error instanceof HttpError && error.status === 404,
    refetch,
  };
}
