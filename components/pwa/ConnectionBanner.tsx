'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { useLanguage } from '@/contexts';
import { connection } from '@/libs/network/connection';

export default function ConnectionBanner() {
  const { t } = useLanguage();
  const client = useQueryClient();
  const { status, restored } = useSyncExternalStore(connection.subscribe, connection.getSnapshot, connection.getServerSnapshot);

  useEffect(() => {
    onlineManager.setEventListener(setOnline => connection.subscribe(() => setOnline(!connection.isOffline())));
    let wasOffline = connection.isOffline();
    const unsubscribe = connection.subscribe(() => {
      const offline = connection.isOffline();
      if (wasOffline && !offline) void client.refetchQueries({ type: 'active' });
      wasOffline = offline;
    });
    const detach = connection.attach();
    return () => {
      unsubscribe();
      detach();
    };
  }, [client]);

  const message =
    status === 'offline' ? t('Sem ligação.') : status === 'slow' ? t('Ligação lenta...') : restored ? t('Ligação reposta') : '';

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[calc(4rem+env(safe-area-inset-top))] z-40 flex justify-center px-4">
      {message && (
        <p className="rounded-full border border-[var(--card-border)] bg-[var(--card-bg)] px-4 py-2 text-sm text-[var(--foreground)] shadow-lg">
          {message}
        </p>
      )}
    </div>
  );
}
