import type { ReleaseCategory, ReleaseNote } from '@/libs/releases/types';
import type { LanguageCode } from '@/libs/languages';
import { localeForLang } from '@/libs/languages';

export const CATEGORY_ORDER: ReleaseCategory[] = ['novo', 'melhorado', 'corrigido'];

/** Resumo sem migração: 1.º item de Novo, senão Melhorado, senão Corrigido. */
export function releaseSummary(note: ReleaseNote): string {
  for (const key of CATEGORY_ORDER) {
    if (note.items[key].length > 0) return note.items[key][0];
  }
  return '';
}

/** `2026-11-20` → `20 de novembro de 2026` (pt) ou `20 November 2026` (en); `null` → vazio. */
export function formatReleaseDate(iso: string | null, lang: LanguageCode = 'pt'): string {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(localeForLang(lang), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
}
