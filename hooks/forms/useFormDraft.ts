import { useCallback, useEffect, useRef } from 'react';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { USER_DATA_PREFIXES, viewerSuffix } from '@/utils/userDataStorage';

const DRAFT_VERSION = 1;

export interface UseFormDraftResult<T> {
  restore: () => T | null;
  discard: () => void;
}

export function useFormDraft<T>(formKey: string, value: T): UseFormDraftResult<T> {
  const viewerId = useViewerId();
  const skipSaveRef = useRef(true);

  const storageKey = viewerId
    ? `${USER_DATA_PREFIXES.DRAFTS}${formKey}${viewerSuffix(viewerId)}`
    : null;

  useEffect(() => {
    if (!storageKey) return;
    if (skipSaveRef.current) {
      skipSaveRef.current = false;
      return;
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify({ v: DRAFT_VERSION, data: value }));
    } catch (error) {
      console.warn(`Error saving draft "${storageKey}":`, error);
    }
  }, [storageKey, value]);

  const restore = useCallback((): T | null => {
    if (!storageKey) return null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { v?: number; data?: T } | null;
      if (!parsed || parsed.v !== DRAFT_VERSION) {
        localStorage.removeItem(storageKey);
        return null;
      }
      return parsed.data ?? null;
    } catch (error) {
      console.warn(`Error reading draft "${storageKey}":`, error);
      localStorage.removeItem(storageKey);
      return null;
    }
  }, [storageKey]);

  const discard = useCallback((): void => {
    if (!storageKey) return;
    skipSaveRef.current = true;
    try {
      localStorage.removeItem(storageKey);
    } catch (error) {
      console.warn(`Error discarding draft "${storageKey}":`, error);
    }
  }, [storageKey]);

  return { restore, discard };
}