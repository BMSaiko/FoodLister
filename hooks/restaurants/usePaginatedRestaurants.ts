"use client";

import { useCallback, useMemo } from "react";
import { useInfiniteQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import type { RestaurantWithDetails } from "@/libs/types";
import { STALE_TIME } from "@/libs/query/client";
import { fetchJson } from "@/libs/query/fetcher";
import { queryKeys } from "@/libs/query/keys";
import { shuffleArray } from "@/utils/random";

export const PAGE_SIZE = 21;
export const RANDOM_SORT = "random";

export interface RestaurantQueryFilters {
  cuisines: string[];
  priceMin: number | null;
  priceMax: number | null;
  ratingMin: number | null;
  location: string;
}

interface UsePaginatedRestaurantsOptions {
  searchQuery?: string | null;
  filters?: Partial<RestaurantQueryFilters>;
  sortBy?: string;
  sortDirection?: string;
}

interface UsePaginatedRestaurantsReturn {
  restaurants: RestaurantWithDetails[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasNext: boolean;
  total: number;
  reload: () => void;
  loadMore: () => void;
  reshuffle: () => void;
}

interface RestaurantsResponse {
  restaurants?: RestaurantWithDetails[];
  pagination?: { hasNext?: boolean; total?: number };
}

interface RestaurantsPage {
  page: number;
  restaurants: RestaurantWithDetails[];
  hasNext: boolean;
  total: number;
}

export function buildRestaurantParams(
  page: number,
  searchQuery: string | null,
  filters: Partial<RestaurantQueryFilters>,
  sortBy: string,
  sortDirection: string
): URLSearchParams {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("limit", String(PAGE_SIZE));
  params.set("sort_by", sortBy === RANDOM_SORT ? "name" : sortBy);
  params.set("sort_direction", sortDirection);
  if (searchQuery) params.set("search", searchQuery);
  if (filters.cuisines?.length) params.set("cuisines", filters.cuisines.join(","));
  if (filters.priceMin != null) params.set("price_min", String(filters.priceMin));
  if (filters.priceMax != null) params.set("price_max", String(filters.priceMax));
  if (filters.ratingMin != null) params.set("rating_min", String(filters.ratingMin));
  if (filters.location?.trim()) params.set("location", filters.location.trim());
  return params;
}

const hasPhoto = (restaurant: RestaurantWithDetails) =>
  (restaurant.images ?? []).some(url => typeof url === "string" && url.trim().startsWith("http"));

export function photosFirst(restaurants: RestaurantWithDetails[]): RestaurantWithDetails[] {
  return [...restaurants.filter(hasPhoto), ...restaurants.filter(restaurant => !hasPhoto(restaurant))];
}

export function keepOrder(previous: RestaurantWithDetails[], next: RestaurantWithDetails[]): RestaurantWithDetails[] {
  const incoming = new Map(next.map(restaurant => [restaurant.id, restaurant]));
  const kept = previous.flatMap(({ id }) => {
    const restaurant = incoming.get(id);
    incoming.delete(id);
    return restaurant ? [restaurant] : [];
  });
  return [...kept, ...incoming.values()];
}

function uniqueById(restaurants: RestaurantWithDetails[]): RestaurantWithDetails[] {
  return [...new Map(restaurants.map(restaurant => [restaurant.id, restaurant])).values()];
}

export function usePaginatedRestaurants(options: UsePaginatedRestaurantsOptions | null): UsePaginatedRestaurantsReturn {
  const client = useQueryClient();
  const searchQuery = options?.searchQuery || null;
  const sortBy = options?.sortBy ?? "name";
  const sortDirection = options?.sortDirection ?? "asc";
  const filters = options?.filters ?? {};
  const request = (page: number) => buildRestaurantParams(page, searchQuery, filters, sortBy, sortDirection).toString();
  const queryKey = queryKeys.public("restaurants", sortBy, request(1));

  const {
    data, error, isPending, isFetching, isFetchingNextPage, hasNextPage, fetchNextPage, refetch,
  } = useInfiniteQuery({
    queryKey,
    staleTime: STALE_TIME.public,
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }): Promise<RestaurantsPage> => {
      const body = await fetchJson<RestaurantsResponse>(`/api/restaurants?${request(pageParam)}`, { signal });
      const items = Array.isArray(body.restaurants) ? body.restaurants : [];
      const page = { page: pageParam, hasNext: Boolean(body.pagination?.hasNext), total: body.pagination?.total ?? 0 };
      if (sortBy !== RANDOM_SORT) return { ...page, restaurants: items };
      const previous = client
        .getQueryData<InfiniteData<RestaurantsPage>>(queryKey)
        ?.pages.find(candidate => candidate.page === pageParam);
      if (previous) return { ...page, restaurants: keepOrder(previous.restaurants, items) };
      return { ...page, restaurants: photosFirst(pageParam === 1 ? shuffleArray(items) : items) };
    },
    getNextPageParam: last => (last.hasNext ? last.page + 1 : undefined),
  });

  const pages = data?.pages;
  const pageCount = pages?.length ?? 0;
  const refreshing = isFetching && !isFetchingNextPage;
  const restaurants = useMemo(() => uniqueById(pages?.flatMap(page => page.restaurants) ?? []), [pages]);

  const loadMore = useCallback(() => {
    if (pageCount === 0 || !hasNextPage || refreshing) return;
    void fetchNextPage({ cancelRefetch: false });
  }, [pageCount, hasNextPage, refreshing, fetchNextPage]);

  const reshuffle = useCallback(() => {
    client.removeQueries({ queryKey: queryKeys.public("restaurants", RANDOM_SORT), type: "inactive" });
  }, [client]);

  return {
    restaurants,
    loading: isPending,
    loadingMore: isFetchingNextPage,
    error: error && !data ? error.message : null,
    hasNext: hasNextPage,
    total: pages?.at(-1)?.total ?? 0,
    reload: refetch,
    loadMore,
    reshuffle,
  };
}
