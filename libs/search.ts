/**
 * Search utilities for FoodLister
 * Includes Haversine distance formula for geolocation-based search
 */

const EARTH_RADIUS_KM = 6371;

/**
 * Calculate the distance between two points on Earth using the Haversine formula.
 * @param lat1 - Latitude of point 1 in degrees
 * @param lng1 - Longitude of point 1 in degrees
 * @param lat2 - Latitude of point 2 in degrees
 * @param lng2 - Longitude of point 2 in degrees
 * @returns Distance in kilometers
 */
export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_KM * c;
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/**
 * Validate that coordinates are within valid ranges.
 */
export function isValidCoordinates(
  latitude: number,
  longitude: number
): boolean {
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    !isNaN(latitude) &&
    !isNaN(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * Supported sort options for restaurant search.
 */
export type RestaurantSortBy = 'rating' | 'distance' | 'price' | 'name' | 'popularity';

export type SortDirection = 'asc' | 'desc';

export interface NearbySearchParams {
  lat: number;
  lng: number;
  radius?: number; // in km, default 10
  sortBy?: RestaurantSortBy;
  sortDirection?: SortDirection;
}

export function parseSearchTerms(query: string): string[] {
  if (!query || !query.trim()) return [];

  const terms = query
    .trim()
    .split(/\s+/)
    .filter(t => t.length > 0);

  const unique = Array.from(new Set(terms));

  return unique.slice(0, 6);
}

export function escapePostgrestPattern(term: string): string {
  return term.replace(/[\\%_]/g, '\\$&');
}

export function quotePostgrestValue(value: string): string {
  return /[",()]/.test(value) ? `"${value.replace(/"/g, '\\"')}"` : value;
}

export function normalizeAccents(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function buildAccentInsensitivePatterns(term: string): string[] {
  const normalized = normalizeAccents(term);
  const escaped = escapePostgrestPattern(term);
  const escapedNormalized = escapePostgrestPattern(normalized);

  const patterns = [`%${escaped}%`];

  if (normalized !== term) {
    patterns.push(`%${escapedNormalized}%`);
  }

  return patterns;
}

export function buildTermConditions(term: string, columns: string[] = ['name', 'location']): string[] {
  return buildAccentInsensitivePatterns(term).flatMap((pattern) => {
    const value = quotePostgrestValue(pattern);
    return columns.map((col) => `${col}.ilike.${value}`);
  });
}

export function applySearchFilter<Q>(query: Q, terms: string[], columns?: string[]): Q {
  if (terms.length === 0) return query;
  const groups = terms.map((term) => buildTermConditions(term, columns).join(','));
  const chainable = query as unknown as Record<string, (filter: string) => Q>;
  return terms.length === 1
    ? chainable.or(groups[0])
    : chainable.and(groups.map((group) => `or(${group})`).join(','));
}
