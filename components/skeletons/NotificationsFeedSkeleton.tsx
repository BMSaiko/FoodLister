'use client';

import React from 'react';
import Link from 'next/link';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import AppIcon from '@/components/ui/icons/Icon';
import { FILTER_GROUPS, FILTER_LABELS } from '@/libs/notifications/filters';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';
import { useLanguage } from '@/contexts';

const ITEM_COUNT = 3;

function FeedItemPlaceholder() {
  return (
    <div className="flex items-start gap-3 p-4 border-b border-white/[0.06] animate-pulse">
      <div className="w-10 h-10 rounded-xl bg-white/[0.04] flex-shrink-0" />
      <div className="flex-1 space-y-2.5">
        <div className="h-4 bg-white/[0.04] rounded w-2/3" />
        <div className="h-3 bg-white/[0.03] rounded w-full" />
      </div>
    </div>
  );
}

export function NotificationsListSkeleton() {
  return (
    <div className="rounded-[18px] border border-white/[0.08] bg-white/[0.02] overflow-hidden" aria-busy="true">
      {Array.from({ length: ITEM_COUNT }).map((_, i) => (
        <FeedItemPlaceholder key={i} />
      ))}
    </div>
  );
}

export default function NotificationsFeedSkeleton() {
  const { t } = useLanguage();
  return (
    <SkeletonStatus text={t('A carregar notificações...')}>
      <div className="min-h-page bg-[var(--background)]">
        <Container variant="wide" className="py-6 sm:py-10">
          <PageHeader
            title={t('Notificações')}
            subtitle="Todas lidas"
            backLink="/restaurants"
            action={
              <div className="flex items-center gap-2">
                <Link
                  href="/users/settings/notifications"
                  aria-label={t('Preferências de notificações')}
                  className="w-11 h-11 grid place-items-center rounded-full border border-white/[0.1] text-white/60 hover:text-white hover:bg-white/[0.06] transition-colors"
                >
                  <AppIcon name="definicoes" className="h-5 w-5" />
                </Link>
              </div>
            }
          />

          <div className="mt-6 lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-10 lg:items-start">
            <nav aria-label={t('Filtros')} className="mb-5 lg:mb-0 lg:sticky lg:top-28">
              <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
                {FILTER_GROUPS.map((tab, i) => (
                  <div
                    key={tab.key}
                    className={`flex items-center justify-between gap-2 px-4 text-sm font-medium whitespace-nowrap min-h-[44px] rounded-full lg:rounded-xl lg:text-left ${
                      i === 0
                        ? 'bg-[var(--primary)] text-black lg:bg-[rgba(245,158,11,0.12)] lg:text-[var(--primary)]'
                        : 'bg-white/[0.04] text-white/60 lg:bg-transparent'
                    }`}
                  >
                    {t(FILTER_LABELS[tab.key])}
                    <span className="text-xs font-mono opacity-70">0</span>
                  </div>
                ))}
              </div>
              <Link
                href="/users/settings/notifications"
                className="hidden lg:flex items-center gap-2 min-h-[44px] mt-3 pt-3 border-t border-white/[0.06] px-4 text-[13px] text-white/50"
              >
                <AppIcon name="definicoes" className="h-4 w-4" />{' '}{t('Preferências de notificações')}
              </Link>
            </nav>

            <div>
              <NotificationsListSkeleton />
            </div>
          </div>
        </Container>
      </div>
    </SkeletonStatus>
  );
}