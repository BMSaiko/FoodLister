const visited: string[] = [];

export function recordVisit(path: string): void {
  if (visited.at(-1) === path) return;
  if (visited.at(-2) === path) visited.pop();
  else visited.push(path);
}

export function forgetVisits(): void {
  visited.length = 0;
}

export function canGoBackInApp(): boolean {
  const { navigation } = window as Window & { navigation?: { canGoBack?: boolean } };
  return navigation?.canGoBack ?? visited.length > 1;
}
