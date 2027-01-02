export function formatCount(n: number): string {
  if (n >= 10000) return (Math.floor(n / 100) / 10).toFixed(1) + 'K+';
  if (n >= 1000) return Math.floor(n / 100) * 100 + '+';
  if (n >= 100) return Math.floor(n / 10) * 10 + '+';
  return String(n);
}