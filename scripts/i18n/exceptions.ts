import type { Exception } from './check-i18n';

export const EXCEPTIONS: Exception[] = [
  { text: 'FoodLister', reason: 'brand name, identical in EN' },
  { text: 'Google Maps', reason: 'brand name, identical in EN' },
  { text: 'Waze', reason: 'brand name, identical in EN' },
  { text: 'Apple Maps', reason: 'brand name, identical in EN' },
  { text: 'Ctrl K', reason: 'keyboard shortcut' },
  { text: '⌘K', reason: 'keyboard shortcut' },
];