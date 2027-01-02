'use client';

import { useEffect } from 'react';
import { toast } from 'react-toastify';
import { useLanguage } from '@/contexts';
import { offlineClickGuard, onNavigationBlocked } from '@/libs/network/navigationGuard';

export default function OfflineNavigationGuard() {
  const { t } = useLanguage();

  useEffect(() => {
    const unsubscribe = onNavigationBlocked(() => {
      toast.info(t('Precisas de ligação para abrir esta página.'), { toastId: 'offline-navigation' });
    });
    window.addEventListener('click', offlineClickGuard, true);
    return () => {
      unsubscribe();
      window.removeEventListener('click', offlineClickGuard, true);
    };
  }, [t]);

  return null;
}
