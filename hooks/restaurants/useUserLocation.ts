'use client';

import { useCallback, useState } from 'react';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';

export interface Position {
  lat: number;
  lng: number;
}

const LOCATION_ERRORS: Record<number, string> = {
  1: 'Permissão de localização recusada. Podes pesquisar à mão.',
  2: 'Localização indisponível.',
  3: 'A localização demorou demasiado.',
};

export function useUserLocation(active: boolean) {
  const client = useQueryClient();
  const viewer = useViewerId() ?? ANONYMOUS_VIEWER;
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const { data: userLocation = null } = useQuery<Position>({
    queryKey: queryKeys.viewer(viewer, 'location'),
    queryFn: skipToken,
    staleTime: Infinity,
  });

  const requestLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('O navegador não suporta localização.');
      return;
    }
    setLocationError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        client.setQueryData(queryKeys.viewer(viewer, 'location'), { lat: coords.latitude, lng: coords.longitude });
        setLocating(false);
      },
      ({ code }) => {
        setLocating(false);
        setLocationError(LOCATION_ERRORS[code] ?? 'Não foi possível obter a localização.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 },
    );
  }, [client, viewer]);

  return {
    userLocation,
    locating,
    locationError,
    needsLocation: active && !userLocation && !locating && !locationError,
    requestLocation,
  };
}
