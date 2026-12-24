'use client';

import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import { useUserLocation, type Position } from '@/hooks/restaurants/useUserLocation';
import { STALE_TIME } from '@/libs/query/client';
import { fetchJson } from '@/libs/query/fetcher';
import { queryKeys } from '@/libs/query/keys';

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

interface UseNearbyRestaurantsReturn {
  restaurants: NearbyRestaurant[];
  meta: NearbyMeta | null;
  loading: boolean;
  error: string | null;
  userLocation: Position | null;
  locationError: string | null;
  needsLocation: boolean;
  requestLocation: () => void;
}

interface UseNearbyRestaurantsOptions {
  active: boolean;
  radius: number;
}

const NO_RESTAURANTS: NearbyRestaurant[] = [];

const searchParams = ({ lat, lng }: Position, radius: number) =>
  new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    radius: String(radius),
    sort_by: 'distance',
    sort_direction: 'asc',
  }).toString();

export function useNearbyRestaurants({ active, radius }: UseNearbyRestaurantsOptions): UseNearbyRestaurantsReturn {
  const { userLocation, locating, locationError, needsLocation, requestLocation } = useUserLocation(active);

  const { data, error, isLoading, isPlaceholderData } = useQuery({
    queryKey: queryKeys.public('restaurants-nearby', userLocation, radius),
    staleTime: STALE_TIME.public,
    placeholderData: keepPreviousData,
    queryFn: active && userLocation
      ? ({ signal }) =>
          fetchJson<{ restaurants?: NearbyRestaurant[]; meta?: NearbyMeta }>(
            `/api/restaurants/nearby?${searchParams(userLocation, radius)}`,
            { signal },
          )
      : skipToken,
  });

  const failure = error && !data ? error.message : null;

  return {
    restaurants: data?.restaurants ?? NO_RESTAURANTS,
    meta: data?.meta ?? null,
    loading: locating || isLoading || isPlaceholderData,
    error: failure,
    userLocation,
    locationError,
    needsLocation,
    requestLocation,
  };
}
