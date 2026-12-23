import type { QueryClient } from '@tanstack/react-query';
import { markRestaurantsChanged } from '@/utils/restaurantsVersion';
import { resourceOf, type Resource } from './keys';

export type WriteEvent = 'restaurant' | 'review' | 'list' | 'meal' | 'profile' | 'follow';

export const AFFECTED: Record<WriteEvent, readonly Resource[]> = {
  restaurant: [
    'restaurants', 'restaurants-nearby', 'restaurants-map', 'hero', 'home-stats', 'cuisines',
    'restaurant', 'lists', 'list', 'feed', 'meals', 'meal', 'profile', 'profile-restaurants', 'search',
  ],
  review: [
    'restaurants', 'restaurants-nearby', 'restaurants-map', 'hero', 'home-stats',
    'restaurant', 'list', 'feed', 'profile', 'profile-reviews', 'profile-restaurants',
  ],
  list: ['home-stats', 'lists', 'list', 'feed', 'profile', 'profile-lists', 'search'],
  meal: ['meals', 'meal', 'feed', 'profile-meals'],
  profile: ['restaurant', 'lists', 'list', 'feed', 'meals', 'meal', 'profile', 'profile-reviews', 'search'],
  follow: ['follow', 'feed', 'profile'],
};

export function invalidateAfter(client: QueryClient, event: WriteEvent) {
  markRestaurantsChanged();
  const affected = new Set<Resource>(AFFECTED[event]);
  return client.invalidateQueries({ predicate: query => affected.has(resourceOf(query.queryKey)) });
}
