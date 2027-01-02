import type { Query, QueryClient } from '@tanstack/react-query';
import { markRestaurantsChanged } from '@/utils/restaurantsVersion';
import { resourceOf, type Resource } from './keys';

export type WriteEvent = 'restaurant' | 'review' | 'list' | 'meal' | 'profile' | 'follow' | 'notification';

export const AFFECTED: Record<WriteEvent, readonly Resource[]> = {
  restaurant: [
    'restaurants', 'restaurants-nearby', 'restaurants-map', 'hero', 'home-stats', 'cuisines',
    'restaurant', 'lists', 'list', 'feed', 'meals', 'meal', 'profile', 'profile-restaurants', 'search',
  ],
  review: [
    'restaurants', 'restaurants-nearby', 'restaurants-map', 'hero', 'home-stats',
    'restaurant', 'list', 'feed', 'profile', 'profile-reviews', 'profile-restaurants',
  ],
  list: ['home-stats', 'restaurant', 'lists', 'list', 'feed', 'profile', 'profile-lists', 'search'],
  meal: ['meals', 'meal', 'feed', 'profile-meals'],
  profile: ['restaurant', 'lists', 'list', 'feed', 'meals', 'meal', 'profile', 'profile-reviews', 'search'],
  follow: ['follow', 'feed', 'profile'],
  notification: ['notifications'],
};

const LOADED_ON_DEMAND: ReadonlySet<Resource> = new Set<Resource>(['profile-reviews', 'profile-lists']);

export interface InvalidateOptions {
  leavingPage?: boolean;
}

export async function invalidateAfter(client: QueryClient, event: WriteEvent, { leavingPage = false }: InvalidateOptions = {}) {
  markRestaurantsChanged();
  const affected = new Set<Resource>(AFFECTED[event]);
  const isAffected = (query: Query) => affected.has(resourceOf(query.queryKey));
  void client.resetQueries({ predicate: query => isAffected(query) && LOADED_ON_DEMAND.has(resourceOf(query.queryKey)) });
  await client.invalidateQueries({ predicate: isAffected, refetchType: leavingPage ? 'none' : 'active' });
}
