import { choiceField, flagField, listField, numberField, textField, type UrlSchema } from '@/hooks/navigation/useUrlState';

export interface RestaurantFilterState {
  cuisines: string[];
  priceMin: number | null;
  priceMax: number | null;
  ratingMin: number | null;
  location: string;
}

export interface NearbyState {
  near: boolean;
  radius: number;
}

interface FilterableRestaurant {
  rating?: number | null;
  price_per_person?: number | null;
  location?: string | null;
  cuisine_types?: any[];
}

export const DEFAULT_RESTAURANT_FILTERS: RestaurantFilterState = {
  cuisines: [],
  priceMin: null,
  priceMax: null,
  ratingMin: null,
  location: '',
};

export const RESTAURANT_SORTS = [
  'random:asc',
  'name:asc',
  'name:desc',
  'rating:desc',
  'price:asc',
  'price:desc',
  'popularity:desc',
] as const;

export type RestaurantSort = (typeof RESTAURANT_SORTS)[number];

export const restaurantFilterFields: UrlSchema<RestaurantFilterState> = {
  cuisines: listField('cuisines'),
  priceMin: numberField('price_min', null, { min: 0 }),
  priceMax: numberField('price_max', null, { min: 0 }),
  ratingMin: numberField('rating_min', null, { min: 1, max: 5 }),
  location: textField('location'),
};

export const nearbyFields: UrlSchema<NearbyState> = {
  near: flagField('near'),
  radius: numberField<number>('radius', 10, { min: 1, max: 100 }),
};

export const restaurantSortField = choiceField<RestaurantSort>('sort', RESTAURANT_SORTS, 'random:asc');

export const cuisineName = (cuisine: any): string | undefined => cuisine.cuisine_type?.name || cuisine.name;

export function filterRestaurants<T extends FilterableRestaurant>(restaurants: T[], filters: RestaurantFilterState): T[] {
  const place = filters.location.trim().toLowerCase();
  return restaurants.filter((restaurant) => {
    if (filters.cuisines.length > 0) {
      const names = (restaurant.cuisine_types || []).map(cuisineName);
      if (!filters.cuisines.some((name) => names.includes(name))) return false;
    }
    if (filters.priceMin != null && (restaurant.price_per_person ?? 0) < filters.priceMin) return false;
    if (filters.priceMax != null && (restaurant.price_per_person ?? Infinity) > filters.priceMax) return false;
    if (filters.ratingMin != null && (restaurant.rating ?? 0) < filters.ratingMin) return false;
    return !place || (restaurant.location || '').toLowerCase().includes(place);
  });
}
