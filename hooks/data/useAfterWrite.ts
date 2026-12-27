import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateAfter, type InvalidateOptions, type WriteEvent } from '@/libs/query/invalidate';

export function useAfterWrite() {
  const client = useQueryClient();
  return useCallback(
    (event: WriteEvent, options?: InvalidateOptions) => invalidateAfter(client, event, options),
    [client],
  );
}
