'use client';

import React from 'react';
import { useLanguage } from '@/contexts';

export default function ReleasesLanguageNotice() {
  const { lang, t } = useLanguage();
  if (lang !== 'pt') return null;
  return <p role="note">{t("As notas de versão estão em inglês.")}</p>;
}