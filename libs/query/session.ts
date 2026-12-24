import type { QueryClient } from '@tanstack/react-query';
import { viewerOf } from './keys';

export function resetForViewer(client: QueryClient, viewerId: string) {
  const cache = client.getQueryCache();
  const stale = cache.findAll({ predicate: query => viewerOf(query.queryKey) !== viewerId });
  const active = stale.filter(query => viewerOf(query.queryKey) === null && query.isActive());
  stale.filter(query => !active.includes(query)).forEach(query => cache.remove(query));
  client.getMutationCache().clear();
  return client.resetQueries({ predicate: query => active.includes(query) });
}

export function dropUnusedViewerData(client: QueryClient) {
  client.removeQueries({ type: 'inactive', predicate: query => viewerOf(query.queryKey) !== null });
}
