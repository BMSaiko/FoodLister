"use client";

import ToviLoader from "@/components/loading/ToviLoader";
import { useLanguage } from "@/contexts";

export default function Loading() {
  const { t } = useLanguage();
  return (
    <div className="flex items-center justify-center min-h-[60vh]" role="status" aria-live="polite">
      <ToviLoader size="md" text={t("A carregar...")} />
    </div>
  );
}