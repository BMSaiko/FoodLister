'use client';

import React from 'react';
import { Container } from '@/components/ui/Container';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';
import { useLanguage } from '@/contexts';

const STATS = ['Restaurantes', 'Utilizadores', 'Rating médio'];
const FEATURES = 4;

export default function HomeSkeleton() {
  const { t } = useLanguage();
  return (
    <SkeletonStatus text={t('A carregar...')}>
      <div className="min-h-page bg-[var(--background)] relative overflow-x-clip pb-28 md:pb-0">
        <section className="relative isolate">
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 pointer-events-none"
            style={{ background: 'radial-gradient(900px 420px at 50% 0, rgba(245,158,11,.1), transparent)' }}
          />
          <Container className="flex flex-col items-center text-center gap-7 py-10 md:py-16 md:min-h-[calc(100dvh-60px)] justify-center">
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-semibold text-[var(--foreground)] tracking-tighter leading-[1.05] max-w-[14ch]">
              {t('Não sabes onde comer?')}
            </h1>
            <p className="text-lg md:text-xl text-[var(--foreground-secondary)] max-w-[46ch]">
              {t('Gira a roleta, descobre um restaurante e guarda-o no teu diário de descobertas.')}
            </p>
            <div className="flex w-full flex-col items-center gap-4">
              <div className="h-[220px] md:h-[240px] w-full max-w-[560px] rounded-2xl bg-white/[0.06] animate-pulse" />
              <div className="h-[52px] w-full max-w-[560px]" />
              <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row md:justify-center">
                <div className="h-[52px] w-full rounded-full bg-white/[0.06] animate-pulse md:w-44" />
                <div className="h-[52px] w-full rounded-full bg-white/[0.06] animate-pulse md:w-44" />
              </div>
            </div>
          </Container>
        </section>

        <div className="border-y border-white/[0.08] py-7">
          <Container>
            <div className="flex justify-center gap-6 md:gap-9">
              {STATS.map((label) => (
                <div key={label}>
                  <div className="h-8 w-[3ch] rounded-md bg-white/[0.08] animate-pulse" />
                  <div className="text-sm text-[var(--foreground-muted)]">{label}</div>
                </div>
              ))}
            </div>
          </Container>
        </div>

        <Container className="pt-14 md:pt-24 pb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-0 md:gap-8">
            {Array.from({ length: FEATURES }).map((_, i) => (
              <div key={i} className="border-t border-white/[0.08] py-5 md:pt-5 flex flex-col gap-3">
                <div className="h-7 w-7 rounded-lg bg-white/[0.08] animate-pulse" />
                <div className="h-6 w-3/4 rounded bg-white/[0.08] animate-pulse" />
                <div className="h-4 w-full rounded bg-white/[0.08] animate-pulse" />
                <div className="h-4 w-2/3 rounded bg-white/[0.08] animate-pulse" />
              </div>
            ))}
          </div>
        </Container>
      </div>
    </SkeletonStatus>
  );
}