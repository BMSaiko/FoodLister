'use client';

import Link from 'next/link';
import { useLanguage } from '@/contexts';

export function ReleasesBackLink() {
  const { t } = useLanguage();
  return (
    <Link href="/novidades" className="mb-4 inline-flex min-h-[44px] items-center text-sm text-[var(--gray-500)] hover:underline">
      {t("← Todas as novidades")}
    </Link>
  );
}