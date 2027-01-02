'use client';

import { useSyncExternalStore } from 'react';
import { useLanguage } from '@/contexts';
import { offlineQueue, queueKey, type QueuedType } from '@/libs/query/offlineQueue';

const notQueued = () => false;

export default function PendingMark({ type, ids, className = '' }: { type: QueuedType; ids: string[]; className?: string }) {
  const { t } = useLanguage();
  const key = queueKey(type, ids);
  const queued = useSyncExternalStore(offlineQueue.subscribe, () => offlineQueue.has(key), notQueued);
  if (!queued) return null;
  return <span className={`whitespace-nowrap text-xs font-normal text-amber-400 ${className}`}>{t('por enviar')}</span>;
}
