export type RequestKind = 'navigation' | 'static' | 'offline-asset' | 'ignore';

export interface ClassifiableRequest {
  method: string;
  url: string;
  mode: string;
}

export function classifyRequest(request: ClassifiableRequest, origin: string): RequestKind {
  if (request.method !== 'GET') return 'ignore';
  const url = new URL(request.url);
  if (url.origin !== origin) return 'ignore';
  if (request.mode === 'navigate') return 'navigation';
  if (url.pathname.startsWith('/_next/static/')) return 'static';
  if (['/offline.html', '/offline.css', '/offline.js', '/offline-tovi.svg'].includes(url.pathname)) return 'offline-asset';
  return 'ignore';
}
