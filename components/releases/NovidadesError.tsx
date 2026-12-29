'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import ErrorState from '@/components/ui/ErrorState';

export default function NovidadesError() {
  const router = useRouter();
  return (
    <ErrorState
      title="Não conseguimos carregar as novidades"
      description="Verifica a tua ligação e tenta de novo."
      onRetry={() => router.refresh()}
    />
  );
}