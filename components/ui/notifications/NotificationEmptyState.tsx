
import React from "react";
import Icon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts';

interface NotificationEmptyStateProps {
  hasQuery?: boolean;
}

export default function NotificationEmptyState({ hasQuery }: NotificationEmptyStateProps) {
  const { t } = useLanguage();
  if (hasQuery) {
    return (
      <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
        <div className="w-12 h-12 rounded-full bg-white/[0.04] flex items-center justify-center mb-4">
          <Icon name="sino" className="h-5 w-5 text-white/10" />
        </div>
        <p className="text-sm text-white/50 font-medium mb-1">{t('Sem resultados')}</p>
        <p className="text-xs text-white/50">{t('Tenta outro termo de pesquisa')}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
      <div className="w-12 h-12 rounded-full bg-white/[0.04] flex items-center justify-center mb-4">
        <Icon name="sino" className="h-5 w-5 text-white/10" />
      </div>
      <p className="text-sm text-white/60 font-medium mb-1">{t('Tudo limpo!')}</p>
      <p className="text-xs text-white/50">{t('As tuas notificações aparecem aqui')}</p>
    </div>
  );
}
