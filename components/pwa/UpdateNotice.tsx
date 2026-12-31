'use client';

import { useState, useSyncExternalStore } from 'react';
import { useLanguage } from '@/contexts';
import { getWaitingWorker, subscribeWaitingWorker } from '@/libs/pwa/updateStore';
import { SKIP_WAITING_MESSAGE } from '@/libs/pwa/worker-source';

const buttonClass = 'min-h-[44px] rounded-xl px-4 text-sm font-medium transition-colors';

export default function UpdateNotice() {
  const { t } = useLanguage();
  const worker = useSyncExternalStore(subscribeWaitingWorker, getWaitingWorker, () => null);
  const [dismissed, setDismissed] = useState<ServiceWorker | null>(null);

  if (!worker || worker === dismissed) return null;

  const update = () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    worker.postMessage({ type: SKIP_WAITING_MESSAGE });
  };

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-sm rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-4 shadow-xl md:bottom-6"
    >
      <p className="text-sm font-medium text-[var(--foreground)]">{t('Nova versão disponível')}</p>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={() => setDismissed(worker)} className={`${buttonClass} text-[var(--foreground-secondary)]`}>
          {t('Depois')}
        </button>
        <button type="button" onClick={update} className={`${buttonClass} bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]`}>
          {t('Atualizar')}
        </button>
      </div>
    </div>
  );
}
