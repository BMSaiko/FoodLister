import React from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/icons/Icon';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';

const RECENT_PANELS = ['Reviews Recentes', 'Listas Recentes'] as const;

export default function AdminUserDetailSkeleton() {
  return (
    <SkeletonStatus text="A carregar utilizador...">
      <div className="space-y-6 max-w-5xl mx-auto">
        <div className="flex items-center justify-between">
          <Link
            href="/admin/users"
            className="flex items-center gap-2 text-sm text-white/50 hover:text-white/80 transition-colors"
          >
            <Icon name="seta-esq" className="h-4 w-4" /> Voltar à lista
          </Link>
          <div className="flex items-center gap-2">
            <div className="h-9 w-28 rounded-full bg-white/5 ring-1 ring-white/10 animate-pulse" />
            <div className="h-7 w-20 rounded-full bg-white/5 ring-1 ring-white/10 animate-pulse" />
          </div>
        </div>

        <div className="relative p-1.5 rounded-[2rem]">
          <div className="absolute inset-0 rounded-[2rem] bg-white/[0.05] ring-1 ring-white/10 backdrop-blur-xl" />
          <div className="relative rounded-[calc(2rem-0.375rem)] p-8 bg-gradient-to-br from-[#0a0a0a] to-[#111111]">
            <div className="flex flex-col md:flex-row gap-6 items-start">
              <div className="w-20 h-20 rounded-full bg-white/5 ring-1 ring-white/10 flex-shrink-0 animate-pulse" />
              <div className="flex-1 min-w-0 space-y-3">
                <div className="h-7 w-1/3 rounded bg-white/10 animate-pulse" />
                <div className="flex flex-wrap items-center gap-4">
                  <div className="h-4 w-32 rounded bg-white/10 animate-pulse" />
                  <div className="h-4 w-24 rounded bg-white/10 animate-pulse" />
                  <div className="h-4 w-28 rounded bg-white/10 animate-pulse" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="relative p-1.5 rounded-[1.5rem]">
              <div className="absolute inset-0 rounded-[1.5rem] bg-white/[0.05] ring-1 ring-white/10" />
              <div className="relative rounded-[calc(1.5rem-0.375rem)] p-5 bg-gradient-to-br from-[#0a0a0a] to-[#111111] text-center animate-pulse">
                <div className="h-3 w-16 rounded-full bg-white/10 mx-auto mb-3" />
                <div className="h-8 w-12 rounded-lg bg-white/10 mx-auto" />
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {RECENT_PANELS.map((title) => (
            <div key={title} className="relative p-1.5 rounded-[2rem]">
              <div className="absolute inset-0 rounded-[2rem] bg-white/[0.05] ring-1 ring-white/10" />
              <div className="relative rounded-[calc(2rem-0.375rem)] p-6 bg-gradient-to-br from-[#0a0a0a] to-[#111111]">
                <h3 className="text-sm font-medium uppercase tracking-[0.15em] text-white/40 mb-4">
                  {title}
                </h3>
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] animate-pulse"
                    >
                      <div className="w-8 h-8 rounded-full bg-white/5" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-4 w-2/3 rounded bg-white/10" />
                        <div className="h-3 w-1/3 rounded bg-white/10" />
                      </div>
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