"use client";

import React from "react";
import { useLanguage } from "@/contexts";
import SkeletonStatus from "@/components/skeletons/SkeletonStatus";

const FACT_ROWS = 3;

export default function MealDetailSkeleton() {
  const { t } = useLanguage();
  return (
    <SkeletonStatus text={t("A carregar detalhes da refeição...")}>
      <div className="min-h-page bg-[var(--background)]">
        <main className="container mx-auto max-w-5xl px-4 py-8">
          <div className="mb-4 h-11 w-28 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
          <header className="mb-6 flex items-center gap-4">
            <div className="h-16 w-16 sm:h-20 sm:w-20 flex-none rounded-2xl bg-white/[0.06] animate-pulse" aria-hidden="true" />
            <div className="min-w-0">
              <div className="mb-1 h-5 w-24 rounded-full bg-white/[0.06] animate-pulse" aria-hidden="true" />
              <h1 className="break-words text-2xl font-bold text-white/90 sm:text-3xl">
                <span aria-hidden="true" className="block h-7 w-2/3 rounded bg-white/[0.06] animate-pulse" />
              </h1>
            </div>
          </header>
          <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
            <div className="space-y-4">
              <section className="rounded-2xl border border-white/[0.06] bg-white/[0.03] px-5">
                {Array.from({ length: FACT_ROWS }).map((_, i) => (
                  <div key={i} className={`flex items-start gap-3 py-3 ${i > 0 ? "border-t border-white/[0.06]" : ""}`}>
                    <div className="mt-1 h-5 w-5 flex-none rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
                    <div className="min-w-0 grid gap-1">
                      <div className="h-3 w-16 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
                      <div className="h-4 w-2/3 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
                    </div>
                  </div>
                ))}
              </section>
              <section className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-5">
                <div className="mb-3 h-3 w-24 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 flex-none rounded-full bg-white/[0.06] animate-pulse" aria-hidden="true" />
                  <div className="min-w-0 grid gap-1">
                    <div className="h-4 w-32 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
                    <div className="h-3 w-20 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
                  </div>
                </div>
              </section>
            </div>
            <aside>
              <div className="grid gap-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.03] p-5">
                <div className="h-3 w-16 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
                <div className="min-h-[44px] rounded-xl bg-white/[0.06] animate-pulse" aria-hidden="true" />
              </div>
            </aside>
          </div>
        </main>
      </div>
    </SkeletonStatus>
  );
}