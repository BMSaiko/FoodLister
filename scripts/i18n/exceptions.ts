import type { Exception } from './check-i18n';

export const EXCEPTIONS: Exception[] = [
  { text: 'FoodLister', reason: 'brand name, identical in EN' },
  { text: 'Tovi', reason: 'mascot brand name, identical in EN' },
  { text: 'v', reason: 'version prefix, identical in EN', file: 'components/releases/ReleaseDate.tsx' },
  { text: 'X', reason: 'mobile cancel shortcut glyph, identical in EN', file: 'components/ui/common/FormActions.tsx' },
  { text: 'Google Maps', reason: 'brand name, identical in EN' },
  { text: 'Waze', reason: 'brand name, identical in EN' },
  { text: 'Apple Maps', reason: 'brand name, identical in EN' },
  { text: 'Ctrl K', reason: 'keyboard shortcut' },
  { text: '⌘K', reason: 'keyboard shortcut' },
  { text: '.ics', reason: 'file extension, identical in EN' },
  { text: 'Algo correu mal', reason: 'global-error cannot depend on providers', file: 'app/global-error.tsx' },
  { text: 'Ocorreu um erro inesperado na aplicação. Tenta de novo ou volta ao início.', reason: 'global-error cannot depend on providers', file: 'app/global-error.tsx' },
  { text: 'Tentar de novo', reason: 'global-error cannot depend on providers', file: 'app/global-error.tsx' },
];