const HIDDEN_PREFIXES = ['/auth', '/admin', '/unauthorized'];

export function showsNavbar(pathname: string | null): boolean {
  if (!pathname) return true;
  return !HIDDEN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
