import { useCallback, useRef } from 'react';

export interface UseStableClientIdResult {
  getClientId: (contentKey: string) => string;
  clearClientId: () => void;
}

export function useStableClientId(): UseStableClientIdResult {
  const ref = useRef<{ id: string; key: string } | null>(null);

  const getClientId = useCallback((contentKey: string): string => {
    if (!ref.current || ref.current.key !== contentKey) {
      ref.current = { id: crypto.randomUUID(), key: contentKey };
    }
    return ref.current.id;
  }, []);

  const clearClientId = useCallback(() => {
    ref.current = null;
  }, []);

  return { getClientId, clearClientId };
}