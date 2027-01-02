"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useLanguage } from "@/contexts";

export default function AuthTemplate({ children }) {
  const { t } = useLanguage();
  useEffect(() => { document.documentElement.classList.remove("auth-leaving"); }, []);
  return (
    <div className="auth-enter">
      <Link
        href="/"
        className="fixed top-4 left-4 z-50 inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-full text-sm text-white/55 hover:text-white hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] transition-colors"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]" aria-hidden="true">
          <path d="M19 12H5" />
          <path d="M12 19l-7-7 7-7" />
        </svg>
        {t("Voltar")}
      </Link>
      {children}
    </div>
  );
}