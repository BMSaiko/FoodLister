'use client';

import React from 'react';
import Icon from '@/components/ui/icons/Icon';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';
import { useLanguage } from '@/contexts';

const CARD_COUNT = 6;

export function FeedCardSkeleton({ media }: { media?: boolean }) {
  return (
    <div className="animate-pulse rounded-2xl border border-white/[0.08] bg-[var(--card-bg)] px-4 py-3.5" aria-hidden="true">
      <div className="flex gap-3">
        <div className="h-10 w-10 rounded-full bg-white/[0.06]" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="h-3 rounded bg-white/[0.06]" />
          <div className="h-3 w-2/5 rounded bg-white/[0.06]" />
        </div>
      </div>
      {media && <div className="mt-3 h-40 rounded-xl bg-white/[0.05]" />}
    </div>
  );
}

export function FeedCardsSkeleton() {
  return (
    <div className="grid gap-3.5" aria-busy="true">
      {Array.from({ length: CARD_COUNT }).map((_, i) => (
        <FeedCardSkeleton key={i} />
      ))}
    </div>
  );
}

export default function FeedSkeleton() {
  const { t } = useLanguage();
  return (
    <SkeletonStatus text={t('A carregar feed...')}>
      <div className="min-h-page" style={{ backgroundColor: 'var(--background)' }}>
        <div className="mx-auto max-w-3xl px-4 py-8">
          <div className="mb-6 flex items-center gap-2.5">
            <Icon name="atividade" className="h-6 w-6 text-[var(--primary)]" />
            <div>
              <h1 className="text-2xl font-semibold text-[var(--gray-900)]">{t('Feed')}</h1>
              <p className="text-sm text-[var(--gray-500)]">{t('O que anda a acontecer à tua volta')}</p>
            </div>
          </div>
          <FeedCardsSkeleton />
        </div>
      </div>
    </SkeletonStatus>
  );
}