'use client';

import { useLanguage } from '@/contexts';

export function NovidadesHeading() {
  const { t } = useLanguage();
  return (
    <div>
      <h1 className="text-3xl font-bold text-[var(--foreground)]">{t("Novidades")}</h1>
      <p className="text-[var(--gray-500)]">{t("O que mudou no FoodLister, versão a versão.")}</p>
    </div>
  );
}