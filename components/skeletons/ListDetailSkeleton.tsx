'use client';

import React from 'react';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';
import { useLanguage } from '@/contexts';

const ROW_COUNT = 6;

function ListRowPlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-[64px_1fr_auto] items-center gap-3 rounded-[14px] border border-white/[0.08] bg-[#0c0c0c] p-2 sm:grid-cols-[76px_1fr_auto] sm:gap-3.5 sm:px-3 sm:py-2.5"
    >
      <div className="h-16 w-16 rounded-[10px] bg-white/[0.06] animate-pulse sm:h-[76px] sm:w-[76px]" />
      <div className="grid min-w-0 gap-1">
        <div className="h-4 w-2/3 rounded bg-white/[0.06] animate-pulse" />
        <div className="h-3 w-1/3 rounded bg-white/[0.06] animate-pulse" />
      </div>
      <div className="h-9 w-16 rounded-md bg-white/[0.06] animate-pulse" />
    </div>
  );
}

export default function ListDetailSkeleton() {
  const { t } = useLanguage();
  return (
    <SkeletonStatus text={t('A carregar lista...')}>
      <div className="min-h-page" style={{ backgroundColor: 'var(--background)' }}>
        <div className="max-w-[1240px] mx-auto px-4 md:px-8 py-5 md:py-6">
          <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-7 items-start">
            <div className="lg:sticky lg:top-20">
              <div aria-hidden="true" className="mb-2 h-11 w-28 rounded bg-white/[0.06] animate-pulse" />
              <aside className="grid gap-3.5">
                <div className="rounded-[14px] border border-white/[0.08] bg-[#0c0c0c] p-5">
                  <div aria-hidden="true" className="h-24 rounded-[10px] bg-white/[0.06] animate-pulse" />
                  <div aria-hidden="true" className="mt-3.5 mb-3 flex items-center gap-2.5">
                    <div className="h-5 w-20 rounded-full bg-white/[0.06] animate-pulse" />
                    <div className="h-5 w-24 rounded bg-white/[0.06] animate-pulse" />
                  </div>
                  <h1 className="text-[26px] lg:text-3xl font-semibold leading-[1.05] tracking-tight text-balance break-words">
                    <span aria-hidden="true" className="block h-7 w-3/4 rounded bg-white/[0.06] animate-pulse" />
                  </h1>
                  <div aria-hidden="true" className="mt-3 h-4 w-2/3 rounded bg-white/[0.06] animate-pulse" />
                  <div aria-hidden="true" className="mt-4 flex gap-2.5">
                    <div className="h-11 flex-1 rounded-[10px] bg-white/[0.06] animate-pulse" />
                    <div className="h-11 flex-1 rounded-[10px] bg-white/[0.06] animate-pulse" />
                  </div>
                </div>
              </aside>
            </div>
            <main className="min-w-0 font-sans">
              <div aria-hidden="true" className="mb-6 h-12 rounded-2xl bg-white/[0.06] animate-pulse" />
              <div aria-hidden="true" className="mb-2.5 h-10 rounded-[10px] bg-white/[0.06] animate-pulse" />
              <div className="grid gap-2">
                {Array.from({ length: ROW_COUNT }).map((_, i) => (
                  <ListRowPlaceholder key={i} />
                ))}
              </div>
            </main>
          </div>
        </div>
      </div>
    </SkeletonStatus>
  );
}