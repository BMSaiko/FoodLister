"use client";

import React from "react";
import { useLanguage } from "@/contexts";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import Icon from "@/components/ui/icons/Icon";
import SkeletonStatus from "@/components/skeletons/SkeletonStatus";

const DELIVERY_ROWS = 3;
const TYPE_ROWS = 4;

function ToggleRowPlaceholder() {
  return (
    <div className="flex items-center justify-between p-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] min-h-[72px]">
      <div className="flex items-center gap-4 flex-1 min-w-0">
        <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-white/[0.06] animate-pulse" />
        <div className="flex-1 min-w-0 grid gap-1">
          <div className="h-4 w-1/3 rounded bg-white/[0.06] animate-pulse" />
          <div className="h-3 w-2/3 rounded bg-white/[0.06] animate-pulse" />
        </div>
      </div>
      <div className="h-7 w-12 flex-shrink-0 rounded-full bg-white/[0.06] animate-pulse" />
    </div>
  );
}

export default function NotificationsSkeleton() {
  const { t } = useLanguage();
  return (
    <SkeletonStatus text={t("A carregar preferencias...")}>
      <div className="min-h-page bg-[#050505]">
        <Container variant="narrow" className="py-6 sm:py-8">
          <PageHeader
            title={t("Preferências de Notificações")}
            subtitle={t("Escolhe que tipo de notificações recebes e como as recebes")}
            backLink="/users/settings"
          />

          <div className="space-y-6">
            <section>
              <h2 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
                <Icon name="campainha-toque" className="h-5 w-5 text-amber-500" />
                {t("Metodo de Entrega")}
              </h2>
              <div className="space-y-3">
                {Array.from({ length: DELIVERY_ROWS }).map((_, i) => (
                  <ToggleRowPlaceholder key={i} />
                ))}
              </div>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
                <Icon name="definicoes" className="h-5 w-5 text-amber-500" />
                {t("Tipos de Notificacao")}
              </h2>
              <div className="space-y-3">
                {Array.from({ length: TYPE_ROWS }).map((_, i) => (
                  <ToggleRowPlaceholder key={i} />
                ))}
              </div>
            </section>

            <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-4">
              <p className="text-sm text-white/50">
                <strong className="text-amber-400">{t("Nota:")}</strong>{" "}
                {t("As notificações push requerem que o teu navegador tenha permissoes de notificacao ativadas.")}
              </p>
            </div>
          </div>
        </Container>
      </div>
    </SkeletonStatus>
  );
}