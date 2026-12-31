'use client';

import React from 'react';
import Skeleton from '@/components/ui/Skeleton';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';
import { useLanguage } from '@/contexts';

const CARD_COUNT = 12;

export default function RestaurantsSkeleton() {
  const { t } = useLanguage();
  return (
    <SkeletonStatus text={t('A carregar restaurantes...')}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
        <h1 className="sr-only">{t('Restaurantes')}</h1>

        <div className="rounded-3xl overflow-hidden mb-8 md:mb-12 min-h-[240px] md:min-h-[300px] bg-white/[0.05] animate-pulse" />

        <div className="mb-6 md:mb-8 space-y-3">
          <div className="mb-6 md:mb-8">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="h-12 w-44 rounded-2xl bg-white/[0.06] animate-pulse" />
                <div className="h-12 w-28 rounded-2xl bg-white/[0.06] animate-pulse" />
              </div>
              <div className="flex items-center gap-3">
                <div className="h-7 w-24 rounded-full bg-white/[0.06] animate-pulse" />
                <div className="h-5 w-24 rounded bg-white/[0.06] animate-pulse" />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: CARD_COUNT }).map((_, i) => (
            <Skeleton key={i} variant="restaurant-card" />
          ))}
        </div>
      </div>
    </SkeletonStatus>
  );
}