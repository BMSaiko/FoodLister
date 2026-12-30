'use client';

import { useLanguage } from '@/contexts';
import { formatReleaseDate } from './helpers';

export function ReleaseDate({ iso, version }: { iso: string | null; version: string }) {
  const { lang } = useLanguage();
  const date = formatReleaseDate(iso, lang);
  return (
    <>
      {date && <time dateTime={iso ?? undefined}>{date}</time>}
      {date && ' · '}v{version}
    </>
  );
}