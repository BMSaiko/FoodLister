const STORAGE_KEY = 'restaurants-version';
let version: string | null = null;

function currentVersion(): string | null {
  if (version || typeof window === 'undefined') return version;
  try {
    version = window.sessionStorage.getItem(STORAGE_KEY);
  } catch {
    version = null;
  }
  return version;
}

export function markRestaurantsChanged(): void {
  version = Date.now().toString(36);
  try {
    window.sessionStorage.setItem(STORAGE_KEY, version);
  } catch {
    return;
  }
}

export function withRestaurantsVersion(url: string): string {
  const current = currentVersion();
  if (!current) return url;
  return `${url}${url.includes('?') ? '&' : '?'}v=${current}`;
}
