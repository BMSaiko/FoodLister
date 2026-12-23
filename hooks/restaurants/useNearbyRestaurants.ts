'use client';

import { useCallback, useState } from 'react';
import { keepPreviousData, skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { STALE_TIME } from '@/libs/query/client';
import { fetchJson } from '@/libs/query/fetcher';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';
import type { RestaurantSortBy, SortDirection } from '@/libs/search';

export interface NearbyRestaurant {
  id: string;
  name: string;
  description: string | null;
  price_per_person: number | null;
  rating: number | null;
  location: string | null;
  source_url: string | null;
  creator: string | null;
  menu_url: string | null;
  phone_numbers: string[];
  creator_id: string | null;
  creator_name: string | null;
  created_at: string;
  updated_at: string;
  images: string[];
  display_image_index: number;
  menu_links: string[];
  menu_images: string[];
  latitude: number | null;
  longitude: number | null;
  review_count: number;
  opening_hours: string | null;
  distance: number;
}

interface NearbyMeta {
  count: number;
  center: { lat: number; lng: number };
  radius_km: number;
  sort_by: string;
  sort_direction: string;
}

interface Position {
  lat: number;
  lng: number;
}

interface NearbySearch extends Position {
  radius: number;
  sortBy: RestaurantSortBy;
  sortDirection: SortDirection;
}

interface UseNearbyRestaurantsReturn {
  restaurants: NearbyRestaurant[];
  meta: NearbyMeta | null;
  loading: boolean;
  error: string | null;
  userLocation: Position | null;
  locationError: string | null;
  requestLocation: () => void;
  searchNearby: (params: Partial<NearbySearch>) => void;
}

interface UseNearbyRestaurantsOptions {
  defaultRadius?: number;
  defaultSortBy?: RestaurantSortBy;
  defaultSortDirection?: SortDirection;
}

const NO_RESTAURANTS: NearbyRestaurant[] = [];

const LOCATION_ERRORS: Record<number, string> = {
  1: 'Location permission denied. You can still search manually.',
  2: 'Location information unavailable.',
  3: 'Location request timed out.',
};

const searchParams = (search: NearbySearch) =>
  new URLSearchParams({
    lat: String(search.lat),
    lng: String(search.lng),
    radius: String(search.radius),
    sort_by: search.sortBy,
    sort_direction: search.sortDirection,
  }).toString();

export function useNearbyRestaurants(options: UseNearbyRestaurantsOptions = {}): UseNearbyRestaurantsReturn {
  const { defaultRadius = 10, defaultSortBy = 'distance', defaultSortDirection = 'asc' } = options;
  const client = useQueryClient();
  const viewer = useViewerId() ?? ANONYMOUS_VIEWER;
  const [search, setSearch] = useState<NearbySearch | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [missingLocation, setMissingLocation] = useState(false);

  const { data: userLocation = null } = useQuery<Position>({
    queryKey: queryKeys.viewer(viewer, 'location'),
    queryFn: skipToken,
    staleTime: Infinity,
  });

  const { data, error, isLoading, isPlaceholderData } = useQuery({
    queryKey: queryKeys.public('restaurants-nearby', search),
    staleTime: STALE_TIME.public,
    placeholderData: keepPreviousData,
    queryFn: search
      ? ({ signal }) =>
          fetchJson<{ restaurants?: NearbyRestaurant[]; meta?: NearbyMeta }>(
            `/api/restaurants/nearby?${searchParams(search)}`,
            { signal },
          )
      : skipToken,
  });

  const searchNearby = useCallback(
    (params: Partial<NearbySearch>) => {
      const lat = params.lat ?? userLocation?.lat;
      const lng = params.lng ?? userLocation?.lng;
      setMissingLocation(lat == null || lng == null);
      if (lat == null || lng == null) return;
      setSearch({
        lat,
        lng,
        radius: params.radius ?? defaultRadius,
        sortBy: params.sortBy ?? defaultSortBy,
        sortDirection: params.sortDirection ?? defaultSortDirection,
      });
    },
    [userLocation, defaultRadius, defaultSortBy, defaultSortDirection],
  );

  const requestLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.');
      return;
    }
    setLocationError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const position = { lat: coords.latitude, lng: coords.longitude };
        client.setQueryData(queryKeys.viewer(viewer, 'location'), position);
        setLocating(false);
        searchNearby(position);
      },
      ({ code }) => {
        setLocating(false);
        setLocationError(LOCATION_ERRORS[code] ?? 'An unknown error occurred while fetching location.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 },
    );
  }, [client, viewer, searchNearby]);

  const failure = error && !data ? error.message : null;

  return {
    restaurants: data?.restaurants ?? NO_RESTAURANTS,
    meta: data?.meta ?? null,
    loading: locating || isLoading || isPlaceholderData,
    error: missingLocation ? 'No location provided. Please enable location access or provide coordinates.' : failure,
    userLocation,
    locationError,
    requestLocation,
    searchNearby,
  };
}
