'use client';

import React from 'react';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';
import { useLanguage } from '@/contexts';

export default function RestaurantDetailSkeleton() {
  const { t } = useLanguage();
  return (
    <SkeletonStatus text={t('A carregar restaurante...')}>
      <div className="min-h-page" style={{ backgroundColor: 'var(--background)' }}>
        <div className="lg:max-w-7xl lg:mx-auto lg:px-4 lg:pt-6 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-x-8 lg:items-start">
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <div className="relative w-full lg:rounded-2xl lg:overflow-hidden">
              <div className="h-[260px] md:h-[420px] lg:h-[480px] bg-white/[0.05] animate-pulse" aria-hidden="true" />
            </div>
          </div>
          <div className="lg:sticky lg:top-20 min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2">
            <div className="max-w-7xl mx-auto px-4 pt-4 pb-2 lg:p-0">
              <div className="h-4 w-1/3 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
              <div className="mt-2 h-4 w-1/2 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
              <h1 className="mt-1 text-3xl md:text-5xl font-bold text-white tracking-tight leading-[1.1] text-balance">
                <span aria-hidden="true" className="block h-8 md:h-12 w-2/3 rounded bg-white/[0.06] animate-pulse" />
              </h1>
              <div className="mt-3 flex flex-wrap gap-2">
                <div className="h-11 w-36 rounded-full bg-white/[0.06] animate-pulse" aria-hidden="true" />
                <div className="h-11 w-36 rounded-full bg-white/[0.06] animate-pulse" aria-hidden="true" />
              </div>
              <div className="mt-4 grid gap-3">
                <div className="h-32 rounded-2xl bg-white/[0.04] animate-pulse" aria-hidden="true" />
                <div className="h-24 rounded-2xl bg-white/[0.04] animate-pulse" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </SkeletonStatus>
  );
}