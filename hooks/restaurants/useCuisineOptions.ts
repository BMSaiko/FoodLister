"use client";

import { useQuery } from "@tanstack/react-query";
import { STALE_TIME } from "@/libs/query/client";
import { fetchJson } from "@/libs/query/fetcher";
import { queryKeys } from "@/libs/query/keys";

export interface CuisineOption {
  id: string;
  name: string;
}

const NO_OPTIONS: CuisineOption[] = [];

export function useCuisineOptions(): CuisineOption[] {
  const { data } = useQuery({
    queryKey: queryKeys.public("cuisines"),
    staleTime: STALE_TIME.reference,
    queryFn: async ({ signal }) => {
      const body = await fetchJson<{ data?: CuisineOption[] }>("/api/cuisine-types", { signal });
      return Array.isArray(body.data) ? body.data.map(({ id, name }) => ({ id, name })) : NO_OPTIONS;
    },
  });
  return data ?? NO_OPTIONS;
}
