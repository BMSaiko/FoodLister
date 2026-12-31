export function safeRedirect(value: unknown, fallback = '/restaurants'): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (/[\s\\]/.test(trimmed)) return fallback;
  if (trimmed.startsWith('//')) return fallback;
  return trimmed;
}