'use client';

import { useLayoutEffect, useEffect, useRef, useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '@/libs/query/client';
import { dropUnusedViewerData, resetForViewer } from '@/libs/query/session';
import { onUserDataCleared } from '@/utils/userDataStorage';
import { useViewerId } from '@/hooks/auth/useViewerId';

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export default function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);
  const viewerId = useViewerId();
  const knownViewer = useRef<string | undefined>(undefined);

  useBrowserLayoutEffect(() => {
    if (viewerId === undefined) return;
    const previous = knownViewer.current;
    knownViewer.current = viewerId;
    if (previous === undefined || previous === viewerId) return;
    void resetForViewer(client, viewerId);
  }, [client, viewerId]);

  useEffect(() => onUserDataCleared(() => dropUnusedViewerData(client)), [client]);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
