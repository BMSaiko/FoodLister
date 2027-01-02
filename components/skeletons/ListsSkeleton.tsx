'use client';

import React from 'react';
import Link from 'next/link';
import { Container } from '@/components/ui/Container';
import Icon from '@/components/ui/icons/Icon';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';
import { useLanguage } from '@/contexts';

const LISTS_GRID_CLASS =
  'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 min-[900px]:gap-x-6 min-[900px]:gap-y-7';
const CARD_COUNT = 6;

export function ListsGridSkeleton() {
  return (
    <div className={LISTS_GRID_CLASS} aria-busy="true">
      {Array.from({ length: CARD_COUNT }).map((_, i) => (
        <div key={i} className="grid gap-3.5 animate-pulse">
          <div className="aspect-[16/10] rounded-2xl bg-white/[0.06]" />
          <div className="h-3.5 w-[30%] rounded bg-white/[0.06]" />
          <div className="h-5 w-3/4 rounded bg-white/[0.06]" />
          <div className="h-3 w-[55%] rounded bg-white/[0.06]" />
        </div>
      ))}
    </div>
  );
}

export default function ListsSkeleton() {
  const { t } = useLanguage();
  return (
    <SkeletonStatus text={t('A carregar listas...')}>
      <main className="min-h-page bg-[var(--background)]">
        <Container className="py-6 sm:py-8">
          <div className="grid gap-0 grid-cols-[minmax(0,1fr)]">
            <section className="min-w-0">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
                <div>
                  <h1 className="text-3xl md:text-4xl font-extrabold text-[var(--foreground)] tracking-tighter leading-tight">
                    {t('As Tuas Listas')}
                  </h1>
                  <p className="text-[var(--foreground-secondary)] mt-1.5 min-h-[2lh] sm:min-h-0">
                    {t('Organiza os teus restaurantes em listas personalizadas')}
                  </p>
                </div>
                <Link
                  href="/lists/create"
                  className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--primary)] text-black font-semibold rounded-full hover:bg-[var(--primary-hover)] transition-colors"
                >
                  <Icon name="mais" className="w-4 h-4" />
                  {t('Nova Lista')}
                </Link>
              </div>
              <ListsGridSkeleton />
            </section>
          </div>
        </Container>
      </main>
    </SkeletonStatus>
  );
}