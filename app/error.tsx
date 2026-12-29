'use client';

import { useEffect } from 'react';
import ErrorState from '@/components/ui/ErrorState';
import { logError } from '@/utils/logger';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logError('Unhandled page error', error, { digest: error.digest });
  }, [error]);

  return (
    <ErrorState
      title="Algo correu mal"
      description="Não conseguimos carregar esta página. Tenta de novo ou volta ao início."
      onRetry={reset}
      backHref="/"
      backLabel="Ir para o início"
    />
  );
}