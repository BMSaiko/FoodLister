import React from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/icons/Icon';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';

const QUICK_ACTIONS = [
  {
    href: '/admin/users',
    icon: 'utilizadores',
    circleClass: 'bg-amber-500/10',
    iconClass: 'text-amber-400',
    title: 'Gerir Utilizadores',
  },
  {
    href: '/admin/restaurants',
    icon: 'refeicoes',
    circleClass: 'bg-emerald-500/10',
    iconClass: 'text-emerald-400',
    title: 'Gerir Restaurantes',
  },
  {
    href: '/admin/reviews',
    icon: 'estrela',
    circleClass: 'bg-blue-500/10',
    iconClass: 'text-blue-400',
    title: 'Moderar Reviews',
  },
] as const;

export default function AdminDashboardSkeleton() {
  return (
    <SkeletonStatus text="A carregar dashboard...">
      <div className="space-y-8 max-w-7xl mx-auto">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-amber-400/60 mb-2">
              Painel de Administração
            </p>
            <h1 className="text-3xl font-bold text-white tracking-tight">Dashboard</h1>
          </div>
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/5 ring-1 ring-white/10 text-white/70 text-sm font-medium">
            <div className="w-4 h-4 rounded-full bg-white/10 animate-pulse" />
            Atualizar
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="rounded-[2rem] p-6 animate-pulse bg-white/[0.03] ring-1 ring-white/5"
            >
              <div className="h-3 w-20 rounded-full bg-white/10 mb-3" />
              <div className="h-8 w-14 rounded-lg bg-white/10" />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <div className="rounded-[2rem] p-6 bg-white/[0.03] ring-1 ring-white/5 animate-pulse">
              <div className="h-3 w-24 rounded-full bg-white/10 mb-4" />
              <div className="h-40 rounded-xl bg-white/[0.06]" />
            </div>
          </div>

          <div className="group relative p-1.5 rounded-[2rem]">
            <div className="absolute inset-0 rounded-[2rem] bg-white/[0.05] ring-1 ring-white/10 backdrop-blur-xl" />
            <div className="relative rounded-[calc(2rem-0.375rem)] p-6 bg-gradient-to-br from-[#0a0a0a] to-[#111111] shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)]">
              <h3 className="text-sm font-medium uppercase tracking-[0.15em] text-white/40 mb-6">
                Ações Rápidas
              </h3>
              <div className="space-y-3">
                {QUICK_ACTIONS.map((action) => (
                  <Link
                    key={action.href}
                    href={action.href}
                    className="group/item flex items-center gap-4 p-3 rounded-xl bg-white/[0.03] ring-1 ring-white/5 hover:bg-white/[0.08] hover:ring-white/15 transition-colors duration-150"
                  >
                    <div
                      className={`w-10 h-10 rounded-full ${action.circleClass} flex items-center justify-center`}
                    >
                      <Icon name={action.icon} className={`h-4 w-4 ${action.iconClass}`} />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-white">{action.title}</p>
                      <div className="h-3 w-1/3 rounded bg-white/10 mt-1 animate-pulse" />
                    </div>
                    <Icon
                      name="seta-diag"
                      className="h-4 w-4 text-white/20 group-hover/item:text-amber-400"
                    />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </SkeletonStatus>
  );
}