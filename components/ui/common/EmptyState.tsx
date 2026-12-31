'use client';

import React from 'react';
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import Icon from '@/components/ui/icons/Icon';

interface EmptyStateProps {
  searchQuery: string | null;
}

export const EmptyState = React.memo<EmptyStateProps>(({ searchQuery }) => {
  const { t } = useLanguage();
  // Se há uma pesquisa, mostra mensagem de "nenhum resultado"
  if (searchQuery) {
    return (
      <div className="w-full flex flex-col items-center justify-center py-6 sm:py-12 px-4">
        <div className="text-center max-w-md">
          <Icon name="pesquisa" className="h-10 w-10 sm:h-12 sm:w-12 text-[var(--foreground-muted)] mx-auto mb-4" />
          <h3 className="text-lg font-medium text-[var(--foreground)] mb-2">{t('Nenhum resultado encontrado')}</h3>
          <p className="text-[var(--foreground-secondary)] mb-6 text-sm sm:text-base">
            {t('Não encontramos nenhum restaurante que corresponda a "{q}".', { q: searchQuery ?? '' })}
          </p>
          <Link href="/restaurants" className="text-primary hover:text-primary-dark font-medium">
            {t('Limpar pesquisa')}
          </Link>
        </div>
      </div>
    );
  }

  // Se não há pesquisa, mostra mensagem para criar primeiro restaurante
  return (
    <div className="w-full flex flex-col items-center justify-center py-6 sm:py-12 px-4">
      <div className="text-center max-w-md">
        <Icon name="panela" className="h-10 w-10 sm:h-12 sm:w-12 text-[var(--foreground-muted)] mx-auto mb-4" />
        <h3 className="text-lg font-medium text-[var(--foreground)] mb-2">{t('Nenhum restaurante cadastrado')}</h3>
        <p className="text-[var(--foreground-secondary)] mb-6 text-sm sm:text-base">
          {t('Começa por adicionar o teu primeiro restaurante para criares a tua coleção gastronómica.')}
        </p>
        <Link
          href="/restaurants/create"
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-[var(--radius-md)] shadow-sm text-[var(--primary-foreground)] bg-primary hover:bg-primary-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary"
        >
          <Icon name="mais" className="h-4 w-4 mr-2" />
          {t('Adicionar Restaurante')}
        </Link>
      </div>
    </div>
  );
});
