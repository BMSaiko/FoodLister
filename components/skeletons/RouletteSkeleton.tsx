'use client';

import React from 'react';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';
import { useLanguage } from '@/contexts';

export function RouletteGridPlaceholder() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="animate-pulse h-64 rounded-2xl bg-white/[0.04]" />
      ))}
    </div>
  );
}

export default function RouletteSkeleton() {
  const { t } = useLanguage();
  return (
    <SkeletonStatus text={t('A carregar restaurantes...')}>
      <div className="min-h-page" style={{ backgroundColor: 'var(--background)' }}>
        <div className="max-w-7xl mx-auto px-4 py-8">
          <div className="text-center mb-8">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-amber-500">{t('Roleta')}</span>
            <h1 className="text-3xl md:text-5xl font-bold text-white tracking-tight mt-1 mb-3">
              {t('Onde vamos comer?')}
            </h1>
            <p className="text-base text-white/40 max-w-xl mx-auto">
              {t('Não consegue decidir? Deixe a roleta escolher o restaurante por si.')}
            </p>
          </div>

          <div className="p-4 rounded-3xl bg-white/[0.02] border border-white/[0.06] mb-8 space-y-4">
            <div>
              <span className="text-[10px] text-white/30 uppercase tracking-[0.15em] font-medium mb-2 block">{t('Fonte')}</span>
              <div className="flex flex-wrap gap-2">
                <div className="h-10 w-24 rounded-xl bg-white/[0.06] animate-pulse" />
              </div>
            </div>

            <div className="space-y-3">
              <div className="mb-6 md:mb-8">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="h-12 w-44 rounded-2xl bg-white/[0.06] animate-pulse" />
                  <div className="h-5 w-24 rounded bg-white/[0.06] animate-pulse" />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="h-11 w-40 rounded-xl bg-white/[0.06] animate-pulse" />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="h-5 w-32 rounded bg-white/[0.06] animate-pulse" />
              <div className="h-[52px] w-44 rounded-2xl bg-white/[0.06] animate-pulse" />
            </div>
          </div>

          <RouletteGridPlaceholder />
        </div>
      </div>
    </SkeletonStatus>
  );
}