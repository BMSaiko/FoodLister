import React from 'react';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';
import { StatsPanelPlaceholder } from '@/components/skeletons/AdminMarketingSkeleton';

const SECTIONS = [
  { title: 'Utilizadores', cards: 3 },
  { title: 'Restaurantes', cards: 3 },
  { title: 'Reviews', cards: 3 },
  { title: 'Listas', cards: 4 },
] as const;

const LISTS = ['Top Restaurantes', 'Listas Populares'] as const;

export default function AdminStatisticsSkeleton() {
  return (
    <SkeletonStatus text="A carregar estatísticas...">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-foreground">Estatísticas Detalhadas</h1>

        {SECTIONS.map((section) => (
          <div key={section.title}>
            <h2 className="text-lg font-semibold mb-3 text-foreground">{section.title}</h2>
            <div
              className={`grid grid-cols-1 gap-4 ${
                section.cards === 4 ? 'md:grid-cols-4' : 'md:grid-cols-3'
              }`}
            >
              {Array.from({ length: section.cards }).map((_, index) => (
                <StatsPanelPlaceholder key={index} />
              ))}
            </div>
          </div>
        ))}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {LISTS.map((title) => (
            <div key={title}>
              <h2 className="text-lg font-semibold mb-3 text-foreground">{title}</h2>
              <div className="rounded-xl border border-white/10 bg-card overflow-hidden">
                <div className="divide-y divide-white/5">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between px-4 py-2.5 animate-pulse"
                    >
                      <div className="h-4 w-1/2 rounded bg-white/[0.06]" />
                      <div className="h-3 w-10 rounded bg-white/[0.06]" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </SkeletonStatus>
  );
}