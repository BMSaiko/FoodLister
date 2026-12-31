"use client";

import React from "react";
import { useLanguage } from "@/contexts";
import SkeletonStatus from "@/components/skeletons/SkeletonStatus";

const ROW_COUNT = 4;

function MealRowPlaceholder() {
  return (
    <div className="grid grid-cols-[48px_1fr] sm:grid-cols-[64px_1fr] gap-2 sm:gap-4 items-center py-3 border-t border-white/[0.06]">
      <div className="grid gap-1">
        <div className="h-6 w-9 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
        <div className="h-3 w-12 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
      </div>
      <div className="grid grid-cols-[56px_1fr_16px] sm:grid-cols-[72px_1fr_20px] gap-2.5 sm:gap-3.5 items-center min-w-0 p-2.5 rounded-[14px] border border-transparent">
        <div className="w-14 h-14 sm:w-[72px] sm:h-[72px] rounded-xl bg-white/[0.06] animate-pulse" aria-hidden="true" />
        <div className="min-w-0 grid gap-1.5">
          <div className="h-4 w-24 rounded-full bg-white/[0.06] animate-pulse" aria-hidden="true" />
          <div className="h-5 w-2/3 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
          <div className="h-3.5 w-1/2 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
        </div>
        <div className="h-4 w-4 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
      </div>
    </div>
  );
}

export function MealsAgendaSkeleton() {
  const { t } = useLanguage();
  const labels = [t("Todas"), t("Organizo"), t("Participo")];
  return (
    <>
      <div className="inline-flex p-[3px] rounded-full bg-white/[0.05] border border-white/[0.06] mt-5 mb-2">
        {labels.map((label, i) => (
          <span
            key={label}
            className={`min-h-11 px-4 rounded-full text-sm flex items-center ${
              i === 0 ? "bg-[var(--primary)] text-black font-semibold" : "text-white/60"
            }`}
          >
            {label}
          </span>
        ))}
      </div>
      <div className="pt-3.5 pb-2">
        <div className="h-4 w-28 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
      </div>
      <div aria-busy="true">
        {Array.from({ length: ROW_COUNT }).map((_, i) => (
          <MealRowPlaceholder key={i} />
        ))}
      </div>
    </>
  );
}

export default function MealsSkeleton() {
  const { t } = useLanguage();
  return (
    <SkeletonStatus text={t("A carregar refeições...")}>
      <div className="min-h-page bg-[var(--background)]">
        <div className="max-w-4xl mx-auto px-4 md:px-8 py-6">
          <div className="mb-2">
            <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tight">{t("Refeições")}</h1>
            <p className="text-white/50 mt-1 text-sm">{t("Gere as tuas refeições agendadas")}</p>
          </div>
          <MealsAgendaSkeleton />
        </div>
      </div>
    </SkeletonStatus>
  );
}