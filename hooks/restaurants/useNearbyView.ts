'use client';

import { useMemo } from 'react';
import { useUrlState } from '@/hooks/navigation/useUrlState';
import { nearbyFields } from '@/hooks/restaurants/restaurantFilterState';
import { useNearbyRestaurants } from '@/hooks/restaurants/useNearbyRestaurants';
import { useUserLocation, type Position } from '@/hooks/restaurants/useUserLocation';
import { haversineDistance } from '@/libs/search';

interface Located {
  latitude?: number | null;
  longitude?: number | null;
}

type SetNearby = ReturnType<typeof useUrlState<{ near: boolean; radius: number }>>[1];

const nearbyActions = (active: boolean, needsLocation: boolean, requestLocation: () => void, setView: SetNearby) => ({
  toggle: () => {
    const next = !active || needsLocation;
    if (next) requestLocation();
    setView({ near: next });
  },
  changeRadius: (radius: number) => {
    if (needsLocation) requestLocation();
    setView({ radius });
  },
});

export function restaurantsWithin<T extends Located>(restaurants: T[], { lat, lng }: Position, radius: number): T[] {
  return restaurants
    .flatMap((restaurant) =>
      restaurant.latitude == null || restaurant.longitude == null
        ? []
        : [{ restaurant, distance: haversineDistance(lat, lng, restaurant.latitude, restaurant.longitude) }],
    )
    .filter(({ distance }) => distance <= radius)
    .sort((a, b) => a.distance - b.distance)
    .map(({ restaurant }) => restaurant);
}

export function useNearbyView() {
  const [{ near: active, radius }, setView] = useUrlState(nearbyFields);
  const nearby = useNearbyRestaurants({ active, radius });
  return { ...nearby, active, radius, ...nearbyActions(active, nearby.needsLocation, nearby.requestLocation, setView) };
}

export function useNearbyWithin<T extends Located>(restaurants: T[]) {
  const [{ near: active, radius }, setView] = useUrlState(nearbyFields);
  const { userLocation, locating, locationError, needsLocation, requestLocation } = useUserLocation(active);
  const matches = useMemo(
    () => (active && userLocation ? restaurantsWithin(restaurants, userLocation, radius) : null),
    [active, userLocation, restaurants, radius],
  );
  return {
    matches,
    active,
    radius,
    loading: locating,
    error: matches?.length === 0 ? `Nenhum restaurante com coordenadas a menos de ${radius} km.` : null,
    locationError,
    ...nearbyActions(active, needsLocation, requestLocation, setView),
  };
}
