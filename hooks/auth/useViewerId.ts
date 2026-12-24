import { useAuth } from '@/contexts/AuthContext';
import { ANONYMOUS_VIEWER } from '@/libs/query/keys';

export function useViewerId(): string | undefined {
  const { user, loading } = useAuth();
  if (user?.id) return user.id;
  return loading ? undefined : ANONYMOUS_VIEWER;
}
