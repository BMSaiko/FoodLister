"use client";

import React from "react";
import { useLanguage } from "@/contexts";
import Icon from "@/components/ui/icons/Icon";
import type { IconName } from "@/components/ui/icons/names";
import FormSection from "@/components/ui/common/FormSection";
import SkeletonStatus from "@/components/skeletons/SkeletonStatus";

const TABS: { key: string; icon: IconName }[] = [
  { key: "Perfil", icon: "perfil" },
  { key: "Privacidade", icon: "escudo" },
  { key: "Estatísticas", icon: "faiscas" },
];

function FieldLabel({ icon, text }: { icon?: IconName; text: string }) {
  return (
    <label className="block text-sm font-medium text-white/50 mb-1.5">
      {icon && <Icon name={icon} className="h-3.5 w-3.5 inline mr-1.5 text-white/25" />}
      {text}
    </label>
  );
}

function InputPlaceholder() {
  return <div className="h-[46px] w-full rounded-xl bg-white/[0.06] animate-pulse" />;
}

export default function SettingsSkeleton() {
  const { t } = useLanguage();
  return (
    <SkeletonStatus text={t("A carregar definições...")}>
      <div className="min-h-page bg-[var(--background)] pb-24 md:pb-8">
        <div className="container mx-auto px-4 py-6 pb-48 md:pb-28 max-w-4xl">
          <div className="mb-6">
            <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tighter">{t("Definições")}</h1>
            <p className="text-white/35 mt-1 text-sm">{t("Gere as suas informações pessoais e privacidade")}</p>
          </div>

          <div className="md:grid md:grid-cols-[220px_1fr] md:gap-8 md:items-start">
            <div className="-mx-4 px-4 mb-6 flex gap-2 overflow-x-auto md:mx-0 md:px-0 md:mb-0 md:flex-col md:gap-1 md:sticky md:top-20 md:overflow-visible">
              {TABS.map((tab, index) => (
                <div
                  key={tab.key}
                  className={`flex-none flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-sm font-medium ${
                    index === 0 ? "bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/25" : "bg-white/[0.03] text-white/50 md:bg-transparent"
                  }`}
                >
                  <Icon name={tab.icon} className="w-5 h-5" />
                  <span>{t(tab.key)}</span>
                </div>
              ))}
              <div className="flex-none flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-sm font-medium bg-white/[0.03] text-white/50 md:bg-transparent md:mt-2 md:border-t md:border-white/[0.08] md:rounded-none md:pt-2">
                <Icon name="sino" className="w-5 h-5" />
                <span>{t("Notificações")}</span>
              </div>
            </div>

            <div>
              <div className="space-y-4">
                <FormSection title={t("Foto de Perfil")} icon={<Icon name="camara" className="w-5 h-5" />}>
                  <div className="flex items-center gap-5">
                    <div className="relative">
                      <div className="w-20 h-20 rounded-2xl bg-white/[0.06] animate-pulse" />
                      <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-lg bg-white/[0.06] animate-pulse" />
                    </div>
                    <div>
                      <p className="text-sm text-white/60">{t("Clique no ícone para alterar a foto")}</p>
                      <p className="text-xs text-white/25 mt-0.5">{t("JPG, PNG ou GIF. Max 5MB.")}</p>
                    </div>
                  </div>
                </FormSection>

                <FormSection title={t("Informações Pessoais")} icon={<Icon name="perfil" className="w-5 h-5" />}>
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="md:col-span-2">
                        <FieldLabel text={t("Nome de Exibição *")} />
                        <InputPlaceholder />
                      </div>
                      <div>
                        <FieldLabel icon="mail" text={t("Email")} />
                        <InputPlaceholder />
                        <p className="text-[10px] text-white/20 mt-1">{t("O email não pode ser alterado")}</p>
                      </div>
                      <div>
                        <FieldLabel icon="telefone" text={t("Telefone")} />
                        <InputPlaceholder />
                      </div>
                      <div>
                        <FieldLabel icon="pin" text={t("Localização")} />
                        <InputPlaceholder />
                      </div>
                      <div>
                        <FieldLabel icon="globo" text={t("Website")} />
                        <InputPlaceholder />
                      </div>
                      <div className="md:col-span-2">
                        <FieldLabel icon="documento" text={t("Bio")} />
                        <div className="h-[86px] w-full rounded-xl bg-white/[0.06] animate-pulse" />
                        <div className="flex justify-between mt-1">
                          <p className="text-[10px] text-white/20">{t("Máximo 500 caracteres")}</p>
                          <div className="h-3 w-10 rounded bg-white/[0.06] animate-pulse" />
                        </div>
                      </div>
                    </div>
                  </div>
                </FormSection>
              </div>
            </div>
          </div>
        </div>
      </div>
    </SkeletonStatus>
  );
}