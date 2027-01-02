import React from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/icons/Icon';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';

const PANEL_SHELL =
  'relative rounded-[calc(2rem-0.375rem)] p-6 bg-gradient-to-br from-[#0a0a0a] to-[#111111] shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)]';
const PANEL_RING = 'absolute inset-0 rounded-[2rem] bg-white/[0.05] ring-1 ring-white/10 backdrop-blur-xl';

export function StatsPanelPlaceholder() {
  return (
    <div className="group relative p-1.5 rounded-[2rem]">
      <div className={PANEL_RING} />
      <div className={PANEL_SHELL}>
        <div className="relative flex items-center justify-between mb-3">
          <div className="h-3 w-16 rounded-full bg-white/10 animate-pulse" />
          <div className="w-9 h-9 rounded-full bg-white/5 ring-1 ring-white/10 animate-pulse" />
        </div>
        <div className="h-8 w-14 rounded-lg bg-white/10 animate-pulse" />
      </div>
    </div>
  );
}

export default function AdminMarketingSkeleton() {
  return (
    <SkeletonStatus text="A carregar marketing...">
      <div className="space-y-8 max-w-7xl mx-auto">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-amber-400/60 mb-2">
              Marketing AI
            </p>
            <h1 className="text-3xl font-bold text-white tracking-tight">Dashboard de Marketing</h1>
          </div>
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/5 ring-1 ring-white/10 text-white/70 text-sm font-medium">
            <div className="w-4 h-4 rounded-full bg-white/10 animate-pulse" />
            Atualizar
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/admin/marketing/campaigns"
            className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/5 ring-1 ring-white/10 text-white/70 text-sm font-medium hover:bg-white/10 hover:text-white transition-colors duration-150"
          >
            <Icon name="marketing" className="h-4 w-4" /> Gerir Campanhas
          </Link>
          <Link
            href="/admin/marketing/posts"
            className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/5 ring-1 ring-white/10 text-white/70 text-sm font-medium hover:bg-white/10 hover:text-white transition-colors duration-150"
          >
            <Icon name="enviar" className="h-4 w-4" /> Gerir Posts
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {Array.from({ length: 4 }).map((_, index) => (
            <StatsPanelPlaceholder key={index} />
          ))}
        </div>

        <div className="group relative p-1.5 rounded-[2rem]">
          <div className={PANEL_RING} />
          <div className={PANEL_SHELL}>
            <h3 className="text-sm font-medium uppercase tracking-[0.15em] text-white/40 mb-6">
              Engagement por Plataforma
            </h3>
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] ring-1 ring-white/5 animate-pulse"
                >
                  <div className="h-4 w-24 rounded bg-white/10" />
                  <div className="h-3 w-32 rounded bg-white/10" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="group relative p-1.5 rounded-[2rem]">
          <div className={PANEL_RING} />
          <div className={PANEL_SHELL}>
            <h3 className="text-sm font-medium uppercase tracking-[0.15em] text-white/40 mb-6">
              Plataformas Ligadas
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] ring-1 ring-white/5 animate-pulse"
                >
                  <div className="h-4 w-16 rounded bg-white/10" />
                  <div className="h-3 w-8 rounded bg-white/10" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </SkeletonStatus>
  );
}

export function AdminCampaignsSkeleton() {
  return (
    <SkeletonStatus text="A carregar campanhas...">
      <div className="space-y-8 max-w-7xl mx-auto">
        <div className="flex items-center justify-between">
          <div>
            <Link
              href="/admin/marketing"
              className="flex items-center gap-1 text-xs text-white/40 hover:text-amber-400 transition-colors mb-2"
            >
              <Icon name="seta-esq" className="h-3 w-3" /> Marketing
            </Link>
            <h1 className="text-3xl font-bold text-white tracking-tight">Campanhas</h1>
          </div>
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-amber-500/10 ring-1 ring-amber-500/20 text-amber-300 text-sm font-medium">
            <Icon name="mais" className="h-4 w-4" /> Nova Campanha
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="group relative p-1.5 rounded-[2rem]">
              <div className={PANEL_RING} />
              <div className={PANEL_SHELL}>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-full bg-white/5 ring-1 ring-white/10 animate-pulse" />
                    <div className="h-3 w-20 rounded bg-white/10 animate-pulse" />
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-8 h-8 rounded-lg bg-white/5 animate-pulse" />
                    <div className="w-8 h-8 rounded-lg bg-white/5 animate-pulse" />
                  </div>
                </div>
                <div className="h-5 w-2/3 rounded bg-white/10 animate-pulse" />
                <div className="h-3 w-full rounded bg-white/10 mt-2 animate-pulse" />
                <div className="h-3 w-24 rounded bg-white/10 mt-3 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </SkeletonStatus>
  );
}

export function AdminPostsSkeleton() {
  return (
    <SkeletonStatus text="A carregar posts...">
      <div className="space-y-8 max-w-7xl mx-auto">
        <div className="flex items-center justify-between">
          <div>
            <Link
              href="/admin/marketing"
              className="flex items-center gap-1 text-xs text-white/40 hover:text-amber-400 transition-colors mb-2"
            >
              <Icon name="seta-esq" className="h-3 w-3" /> Marketing
            </Link>
            <h1 className="text-3xl font-bold text-white tracking-tight">Posts</h1>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-full bg-white/5 ring-1 ring-white/10">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/20 text-amber-300 text-sm font-medium">
                <Icon name="lista" className="h-3.5 w-3.5" /> Lista
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-white/50 text-sm font-medium">
                <Icon name="calendario-dias" className="h-3.5 w-3.5" /> Calendário
              </div>
            </div>
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-amber-500/10 ring-1 ring-amber-500/20 text-amber-300 text-sm font-medium">
              <Icon name="mais" className="h-4 w-4" /> Novo Post
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="group relative p-1.5 rounded-[2rem]">
              <div className={PANEL_RING} />
              <div className={PANEL_SHELL}>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-full bg-white/5 ring-1 ring-white/10 animate-pulse" />
                    <div className="space-y-1.5">
                      <div className="h-3 w-24 rounded bg-white/10 animate-pulse" />
                      <div className="h-3 w-16 rounded bg-white/10 animate-pulse" />
                    </div>
                  </div>
                  <div className="h-5 w-16 rounded-full bg-white/5 ring-1 ring-white/10 animate-pulse" />
                </div>
                <div className="h-4 w-full rounded bg-white/10 animate-pulse" />
                <div className="h-3 w-2/3 rounded bg-white/10 mt-2 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </SkeletonStatus>
  );
}