"use client";

import ToviLoader from "@/components/loading/ToviLoader";
import { useLanguage } from "@/contexts";

export default function UserLoadingPage() {
  const { t } = useLanguage();
  return (
    <div className="min-h-page flex items-center justify-center bg-[var(--background)]" role="status" aria-live="polite">
      <ToviLoader size="md" text={t("A carregar perfil...")} />
    </div>
  );
}