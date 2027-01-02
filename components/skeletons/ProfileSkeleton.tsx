"use client";

import React from "react";
import { useLanguage } from "@/contexts";
import SkeletonStatus from "@/components/skeletons/SkeletonStatus";

const STAT_CARDS = 4;
const TAB_COUNT = 5;
const REVIEW_CARDS = 3;

export default function ProfileSkeleton() {
  const { t } = useLanguage();
  return (
    <SkeletonStatus text={t("A carregar perfil...")}>
      <div className="min-h-page bg-[var(--background)]">
        <div className="max-w-5xl mx-auto px-4 py-6">
          <section className="relative mb-6">
            <div className="w-full h-32 md:h-44 rounded-3xl bg-white/[0.06] animate-pulse" aria-hidden="true" />
            <div className="px-4 md:px-6 -mt-12 relative z-10">
              <div className="flex flex-col md:flex-row md:items-end gap-4">
                <div className="relative flex-shrink-0">
                  <div className="w-24 h-24 md:w-28 md:h-28 rounded-2xl bg-white/[0.08] ring-4 ring-[#050505] animate-pulse" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="h-7 w-40 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mt-2">
                    <div className="h-4 w-24 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
                    <div className="h-4 w-32 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <div className="h-11 w-28 rounded-xl bg-white/[0.06] animate-pulse" aria-hidden="true" />
                </div>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            {Array.from({ length: STAT_CARDS }).map((_, i) => (
              <div key={i} className="p-1.5 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
                <div className="p-3 md:p-4 rounded-xl bg-white/[0.03] text-center">
                  <div className="h-6 w-10 mx-auto rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
                  <div className="h-2.5 w-14 mx-auto mt-1.5 rounded bg-white/[0.06] animate-pulse" aria-hidden="true" />
                </div>
              </div>
            ))}
          </div>

          <div className="p-1.5 rounded-3xl bg-white/[0.02] border border-white/[0.06]">
            <div className="rounded-2xl bg-white/[0.03] overflow-hidden">
              <div className="border-b border-white/[0.06] mb-0">
                <div className="flex overflow-x-auto">
                  {Array.from({ length: TAB_COUNT }).map((_, i) => (
                    <div key={i} className="h-12 w-28 flex-none rounded bg-white/[0.04] animate-pulse m-2" aria-hidden="true" />
                  ))}
                </div>
              </div>
              <div className="p-4 md:p-6">
                <div className="space-y-3">
                  {Array.from({ length: REVIEW_CARDS }).map((_, i) => (
                    <div key={i} className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] animate-pulse h-24" aria-hidden="true" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </SkeletonStatus>
  );
}