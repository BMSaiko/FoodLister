import { useState } from 'react';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { ANONYMOUS_VIEWER } from '@/libs/query/keys';

export function useProfileViewer() {
  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;
  const [hadSession, setHadSession] = useState(false);
  if (viewer !== ANONYMOUS_VIEWER && !hadSession) setHadSession(true);

  const signedOut = hadSession && viewerId === ANONYMOUS_VIEWER;
  return { viewer, signedOut, ready: viewerId !== undefined && !signedOut };
}
