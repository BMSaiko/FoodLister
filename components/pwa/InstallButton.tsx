'use client';

import { useSyncExternalStore } from 'react';
import { useLanguage } from '@/contexts';
import Icon from '@/components/ui/icons/Icon';
import {
  getInstallOption,
  getServerInstallOption,
  promptInstall,
  subscribeInstallOption,
} from '@/libs/pwa/installStore';

export default function InstallButton({ className = '' }: { className?: string }) {
  const { t } = useLanguage();
  const option = useSyncExternalStore(subscribeInstallOption, getInstallOption, getServerInstallOption);

  if (option === 'none') return null;
  if (option === 'ios') {
    return (
      <p className={`min-h-[44px] flex items-center px-3 text-sm text-[var(--foreground-secondary)] ${className}`}>
        {t('iPhone: Partilhar > Adicionar ao ecrã principal')}
      </p>
    );
  }
  return (
    <button
      type="button"
      onClick={() => void promptInstall()}
      className={`min-h-[44px] flex items-center gap-3 px-3 text-sm rounded-xl text-amber-400 hover:bg-amber-500/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 ${className}`}
    >
      <Icon name="descarregar" className="w-4 h-4" /> {t('Instalar app')}
    </button>
  );
}
