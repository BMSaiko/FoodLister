'use client';

import { useEffect } from 'react';
import ErrorState from '@/components/ui/ErrorState';
import { logError } from '@/utils/logger';
import { useLanguage } from '@/contexts';

export default function UserError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useLanguage();
  useEffect(() => {
    logError('Profile page error', error, { digest: error.digest });
  }, [error]);

  return (
    <ErrorState
      title={t('Não conseguimos carregar este perfil')}
      description="Verifica a tua ligação e tenta de novo dentro de momentos."
      onRetry={reset}
      backHref="/restaurants"
      backLabel="Ver restaurantes"
    />
  );
}