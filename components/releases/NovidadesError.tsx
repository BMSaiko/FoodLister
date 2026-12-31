'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import ErrorState from '@/components/ui/ErrorState';
import { useLanguage } from '@/contexts';

export default function NovidadesError() {
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <ErrorState
      title={t('Não conseguimos carregar as novidades')}
      description="Verifica a tua ligação e tenta de novo."
      onRetry={() => router.refresh()}
    />
  );
}