'use client';

import React from 'react';
import Ico from '@/components/ui/icons/Ico';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';
import { useLanguage } from '@/contexts';

const LIST_ROWS = 5;

export default function MapSkeleton() {
  const { t } = useLanguage();
  return (
    <SkeletonStatus text={t('A carregar mapa...')}>
      <main className="min-h-page bg-[var(--background)]">
        <div className="relative h-[calc(100dvh-148px)] md:h-[calc(100dvh-60px)] min-h-0">
          <div className="absolute inset-0">
            <div className="h-full bg-[var(--background-secondary)] animate-pulse" aria-hidden="true" />
          </div>

          <div className="absolute top-2 left-2 right-14 lg:left-[26rem] lg:right-16 z-[1001] flex flex-col gap-2 pointer-events-none">
            <div className="relative max-w-md">
              <div
                className="w-full min-h-[44px] pl-10 pr-10 rounded-full bg-[#0d0d0d]/95 backdrop-blur border border-white/[0.08] animate-pulse"
                aria-hidden="true"
              />
              <Ico name="search" className="absolute pointer-events-none left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50" />
            </div>
            <div
              className="inline-flex items-center min-h-[40px] w-36 rounded-full border border-white/[0.08] bg-[#0d0d0d]/95 backdrop-blur animate-pulse"
              aria-hidden="true"
            />
          </div>

          <section
            aria-label={t('Restaurantes no mapa')}
            className="absolute z-[1000] inset-x-0 bottom-0 h-[42%] lg:inset-x-auto lg:left-4 lg:top-4 lg:bottom-4 lg:w-96 lg:h-auto flex flex-col rounded-t-2xl lg:rounded-2xl bg-[#0d0d0d]/95 backdrop-blur border border-white/[0.08] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 px-4 min-h-[56px] flex-shrink-0 rounded-t-2xl">
              <span className="text-sm font-bold text-white/90">{t('Restaurantes no Mapa')}</span>
              <span className="flex items-center gap-2">
                <span className="h-5 w-8 rounded-full bg-white/[0.06] animate-pulse" aria-hidden="true" />
              </span>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3 space-y-1.5">
              {Array.from({ length: LIST_ROWS }).map((_, i) => (
                <div key={i} className="h-14 rounded-xl bg-white/[0.03] border border-white/[0.06] animate-pulse" aria-hidden="true" />
              ))}
            </div>
          </section>
        </div>
      </main>
    </SkeletonStatus>
  );
}