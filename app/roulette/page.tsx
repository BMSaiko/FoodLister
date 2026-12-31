"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useAuthUser } from '@/hooks/auth/useAuthUser';
import RestaurantRoulette from "@/components/ui/RestaurantRoulette";
import RestaurantCard from "@/components/ui/RestaurantCard";
import RestaurantFilters from "@/components/ui/Filters/RestaurantFilters";
import NearbyBar from "@/components/ui/Nearby/NearbyBar";
import { useNearbyRestaurants } from "@/hooks/restaurants/useNearbyRestaurants";
import { buildRestaurantParams } from "@/hooks/restaurants/usePaginatedRestaurants";
import { DEFAULT_RESTAURANT_FILTERS, type RestaurantFilterState } from "@/hooks/restaurants/restaurantFilterState";
import { useCuisineOptions } from "@/hooks/restaurants/useCuisineOptions";
import { usePageTitle } from "@/hooks/usePageTitle";
import ToviSpinner from '@/components/loading/ToviSpinner';
import { RouletteGridPlaceholder } from '@/components/skeletons/RouletteSkeleton';
import ErrorState from '@/components/ui/ErrorState';
import EmptyState from '@/components/ui/EmptyState';
import Link from "next/link";
import Icon from '@/components/ui/icons/Icon';
import { withRestaurantsVersion } from '@/utils/restaurantsVersion';
import { useLanguage } from "@/contexts";
import { logError } from '@/utils/logger';

interface Restaurant {
  id: string;
  name: string;
  images?: string[];
  rating?: number;
  price_per_person?: number;
  location?: string;
  cuisine_types: any[];
  features?: any[];
  dietary_options?: any[];
  created_at?: string;
  updated_at?: string;
  visited: boolean;
}

interface UserList {
  id: string;
  name: string;
  restaurantCount: number;
  restaurants?: Restaurant[];
}

export default function RoulettePage() {
  const { t } = useLanguage();
  usePageTitle("Roleta - FoodLister");
  const { user } = useAuthUser();
  const [allRestaurants, setAllRestaurants] = useState<Restaurant[]>([]);
  const [userLists, setUserLists] = useState<UserList[]>([]);
  const [listCache, setListCache] = useState<Record<string, Restaurant[]>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [listLoading, setListLoading] = useState<string | null>(null);
  const [showRoulette, setShowRoulette] = useState(false);
  const [source, setSource] = useState<"all" | string>("all");
  const [nearbyActive, setNearbyActive] = useState(false);
  const [nearbyRadius, setNearbyRadius] = useState(10);
  const nearby = useNearbyRestaurants({ active: nearbyActive, radius: nearbyRadius });
  const [filters, setFilters] = useState<RestaurantFilterState>(DEFAULT_RESTAURANT_FILTERS);
  const [filteredRestaurants, setFilteredRestaurants] = useState<Restaurant[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const cuisineOptions = useCuisineOptions();
  const serverMode = source === "all" && !nearbyActive;

  // Fetch user lists
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function fetchLists() {
      try {
        const res = await fetch("/api/lists?limit=50");
        if (res.ok && !cancelled) {
          const data = await res.json();
          setUserLists(data.lists || []);
        }
      } catch (e) { logError('Roulette lists fetch failed', e); }
    }
    fetchLists();
    return () => { cancelled = true; };
  }, [user]);

  // Server-side filtering for the "all" source
  useEffect(() => {
    if (!serverMode) return;
    let cancelled = false;
    async function fetchRestaurants() {
      setLoading(true);
      try {
        const params = buildRestaurantParams(1, null, filters, "name", "asc");
        const res = await fetch(withRestaurantsVersion(`/api/restaurants?${params.toString()}`));
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json();
          setAllRestaurants(data.restaurants || []);
          setTotalCount(data.pagination?.total || 0);
          setLoadError(false);
        } else {
          setLoadError(true);
          logError('Roulette restaurants fetch failed', new Error(`HTTP ${res.status}`));
        }
      } catch (e) {
        if (!cancelled) {
          setLoadError(true);
          logError('Roulette restaurants fetch failed', e);
        }
      }
      finally { if (!cancelled) setLoading(false); }
    }
    fetchRestaurants();
    return () => { cancelled = true; };
  }, [serverMode, filters, reloadKey]);

  // Fetch restaurants for a specific list when selected
  const fetchListRestaurants = useCallback(async (listId: string) => {
    if (listCache[listId]) return listCache[listId];
    setListLoading(listId);
    try {
      const res = await fetch(`/api/lists/${listId}`);
      if (res.ok) {
        const data = await res.json();
        const restaurants = (data.list?.restaurants || []).map((r: any) => ({
          ...r,
          cuisine_types: r.restaurant_cuisine_types?.map((ct: any) => ct.cuisine_types) || [],
        }));
        setListCache(prev => ({ ...prev, [listId]: restaurants }));
        return restaurants;
      }
    } catch (e) { console.error("Error fetching list:", e); }
    finally { setListLoading(null); }
    return [];
  }, [listCache]);

  // Handle source change
  const handleSourceChange = async (newSource: "all" | string) => {
    setSource(newSource);
    if (newSource !== "all") {
      await fetchListRestaurants(newSource);
    }
  };

  // Get random winner from server for the "all" source (filters + sort, retry once)
  const getRandomWinner = async (): Promise<Restaurant> => {
    let total = totalCount;
    for (let i = 0; i < 2; i++) {
      if (total === 0) throw new Error("Sem restaurantes para sortear");
      const position = Math.floor(Math.random() * total) + 1;
      const params = buildRestaurantParams(position, null, filters, "name", "asc");
      params.set("limit", "1");
      const res = await fetch(withRestaurantsVersion(`/api/restaurants?${params.toString()}`));
      if (!res.ok) throw new Error(`Failed to fetch restaurant: ${res.status}`);
      const data = await res.json();
      const restaurants = data.restaurants || [];
      if (restaurants.length > 0) return restaurants[0];
      // Total changed since the last fetch; refresh and retry once
      total = data.pagination?.total || 0;
      setTotalCount(total);
    }
    throw new Error("Sorteio falhou: posição vazia");
  };

  // Source restaurants (before filters)
  const sourceRestaurants = useMemo(() => {
    if (source === "all") return allRestaurants;
    return listCache[source] || [];
  }, [source, allRestaurants, listCache]);
  const hasSourceData = serverMode || sourceRestaurants.length > 0;

  // ponytail: "all" filters on the server; lists/nearby keep the client-mode RestaurantFilters
  const baseForFilter = nearbyActive ? (nearby.restaurants as unknown as Restaurant[]) : sourceRestaurants;
  const handleFiltered = useCallback((f: Restaurant[]) => setFilteredRestaurants(f), []);
  const poolRestaurants = serverMode ? allRestaurants : filteredRestaurants;
  const poolCount = serverMode ? totalCount : poolRestaurants.length;

  return (
    <div className="min-h-page" style={{ backgroundColor: "var(--background)" }}>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Hero */}
        <div className="text-center mb-8">
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-amber-500">{t("Roleta")}</span>
          <h1 className="text-3xl md:text-5xl font-bold text-white tracking-tight mt-1 mb-3">
            {t("Onde vamos comer?")}
          </h1>
          <p className="text-base text-white/40 max-w-xl mx-auto">
            {t("Não consegues decidir? Deixa a roleta escolher o restaurante por ti.")}
          </p>
        </div>

        {/* Source + Filters + Spin */}
        <div className="p-4 rounded-3xl bg-white/[0.02] border border-white/[0.06] mb-8 space-y-4">
          {/* Source selector */}
          <div>
            <span className="text-[10px] text-white/30 uppercase tracking-[0.15em] font-medium mb-2 block">{t('Fonte')}</span>
            <div className="flex gap-2 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
              <button
                onClick={() => handleSourceChange("all")}
                className={`shrink-0 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors duration-150 ${
                  source === "all"
                    ? "bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/25"
                    : "bg-white/[0.04] text-white/50 border border-white/[0.06] hover:bg-white/[0.08]"
                }`}
              >
                {t("Todos ({count})", { count: totalCount })}
              </button>
              {userLists.map(list => (
                <button
                  key={list.id}
                  onClick={() => handleSourceChange(list.id)}
                  disabled={listLoading === list.id}
                  className={`shrink-0 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors duration-150 ${
                    source === list.id
                      ? "bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/25"
                      : "bg-white/[0.04] text-white/50 border border-white/[0.06] hover:bg-white/[0.08]"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    {listLoading === list.id ? (
                      <ToviSpinner className="w-3.5 h-3.5" />
                    ) : (
                      <Icon name="lista" className="h-3.5 w-3.5" />
                    )}
                    {list.name.length > 18 ? list.name.slice(0, 18) + "..." : list.name}
                    <span className="text-white/25">({list.restaurantCount})</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Reused /restaurants filter + nearby (ponytail: one filter system) */}
          <div className="space-y-3">
            {serverMode ? (
              <RestaurantFilters
                filters={filters}
                onFiltersChange={setFilters}
                cuisineOptions={cuisineOptions.map((c) => c.name)}
                totalRestaurants={totalCount}
              />
            ) : (
              <RestaurantFilters restaurants={baseForFilter} onFiltered={handleFiltered} />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <NearbyBar
                active={nearbyActive}
                onToggle={() => { if (!nearbyActive) nearby.requestLocation(); setNearbyActive(v => !v); }}
                radius={nearbyRadius}
                onRadius={setNearbyRadius}
                loading={nearby.loading}
                error={nearby.error}
                locationError={nearby.locationError}
              />
              {nearbyActive && nearby.meta && (
                <span className="text-xs text-white/40">{t("{count} restaurantes a {radius} km", { count: nearby.meta.count, radius: nearby.meta.radius_km })}</span>
              )}
            </div>
          </div>

          {/* Spin button */}
          <div className="flex items-center justify-between pt-2">
            <p className="text-sm text-white/30">
              {poolCount === 1 ? t("1 restaurante disponível") : t("{count} restaurantes disponíveis", { count: poolCount })}
              {!serverMode && (nearbyActive ? nearby.restaurants.length : sourceRestaurants.length) > 0 && (
                <span className="text-white/30"> {t("(filtrados de {count})", { count: nearbyActive ? nearby.restaurants.length : sourceRestaurants.length })}</span>
              )}
            </p>
            <button
              onClick={() => setShowRoulette(true)}
              disabled={poolRestaurants.length === 0}
              className={`flex items-center gap-3 px-6 py-3.5 rounded-2xl font-bold text-base transition-colors duration-300 min-h-[52px] ${
                poolRestaurants.length === 0
                  ? "bg-white/[0.04] text-white/20 cursor-not-allowed"
                  : "bg-amber-500 text-black hover:bg-amber-400 active:scale-[0.98]"
              }`}
            >
              <Icon name="baralhar" className="h-5 w-5" />
              <span>{t("Girar roleta")}</span>
            </button>
          </div>
        </div>

        {/* Restaurant preview grid */}
        {loading ? (
          <RouletteGridPlaceholder />
        ) : loadError ? (
          <ErrorState
            title={t('Não conseguimos carregar os restaurantes')}
            description="Verifica a tua ligação e tenta de novo."
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        ) : poolRestaurants.length === 0 ? (
          <EmptyState
            mascot={hasSourceData ? "a-pensar" : "a-dormir"}
            title={hasSourceData ? t('Sem resultados') : t('Ainda não há restaurantes')}
            description={hasSourceData
              ? "Ajuste os filtros para encontrar restaurantes."
              : "Selecione uma lista com restaurantes ou use todos."}
            action={hasSourceData ? (
              <button
                type="button"
                onClick={() => { setSource("all"); setFilters(DEFAULT_RESTAURANT_FILTERS); }}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/[0.03] border border-white/[0.08] text-[var(--foreground)] font-medium rounded-full hover:bg-white/[0.06] transition-colors"
              >
                {t('Limpar filtros')}
              </button>
            ) : (
              <Link href="/lists" className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--primary)] text-black font-semibold rounded-full hover:bg-[var(--primary-hover)] transition-colors">
                {t('Ver listas')}
              </Link>
            )}
          />
        ) : (
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-[0.1em] text-white/40 mb-3">{t("Na roleta")}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {poolRestaurants.slice(0, 9).map(r => (
                <RestaurantCard key={r.id} restaurant={r as any} />
              ))}
            </div>
            {poolCount > 9 && (
              <p className="text-center text-sm text-white/20 mt-4">{t("+{n} mais", { n: poolCount - 9 })}</p>
            )}
          </div>
        )}
      </div>

      {/* Roulette Modal */}
      {showRoulette && (
        <RestaurantRoulette
          restaurants={poolRestaurants}
          onClose={() => setShowRoulette(false)}
          onGetWinner={serverMode ? getRandomWinner : undefined}
        />
      )}
    </div>
  );
}
