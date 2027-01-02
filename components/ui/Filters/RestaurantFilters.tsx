"use client";

import React, { useState, useMemo } from "react";
import Icon from '@/components/ui/icons/Icon';
import DraftInput from '@/components/ui/Filters/DraftInput';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  DEFAULT_RESTAURANT_FILTERS,
  cuisineName,
  filterRestaurants,
  type RestaurantFilterState,
  type RestaurantSort,
} from '@/hooks/restaurants/restaurantFilterState';

interface Restaurant {
  id: string;
  name: string;
  rating?: number;
  price_per_person?: number;
  location?: string;
  visited: boolean;
  cuisine_types: any[];
}

interface RestaurantFiltersProps {
  /** só para o modo cliente (roulette, listas); em /restaurants o servidor filtra */
  restaurants?: Restaurant[];
  /** modo cliente: recebe a lista filtrada. Sem isto o componente só emite `onFiltersChange` */
  onFiltered?: (filtered: Restaurant[]) => void;
  /** opções de cozinha de fonte própria (ex.: /api/cuisine-types); sem isto derivam de `restaurants` */
  cuisineOptions?: string[];
  /** signals whether any filter is active (drives paginated vs all-mode feed) */
  onActiveChange?: (active: boolean) => void;
  /** extra controls rendered on the same row, right of the filters toggle */
  rightSlot?: React.ReactNode;
  filters?: RestaurantFilterState;
  onFiltersChange?: React.Dispatch<React.SetStateAction<RestaurantFilterState>>;
  /** real DB count of restaurants (not the loaded page) */
  totalRestaurants?: number;
  sort?: RestaurantSort;
  onSortChange?: (sort: RestaurantSort) => void;
  /** "mock": estilo limpo do mockup de /lists/[id] */
  variant?: "default" | "mock";
}

const EMPTY_RESTAURANTS: Restaurant[] = [];

const priceValue = (text: string) => (text ? Number(text) : null);
const priceText = (text: string) => String(priceValue(text) ?? "");

export default function RestaurantFilters({ restaurants = EMPTY_RESTAURANTS, onFiltered, cuisineOptions, onActiveChange, rightSlot, filters: controlledFilters, onFiltersChange, sort, onSortChange, totalRestaurants, variant = "default" }: RestaurantFiltersProps) {
  const { t } = useLanguage();
  const [showFilters, setShowFilters] = useState(false);
  const [ownFilters, setOwnFilters] = useState(DEFAULT_RESTAURANT_FILTERS);
  const [draftVersion, setDraftVersion] = useState(0);
  const filters = controlledFilters ?? ownFilters;
  const setFilters = controlledFilters && onFiltersChange ? onFiltersChange : setOwnFilters;

  // Extract unique cuisines
  const availableCuisines = useMemo<Array<[string, number | undefined]>>(() => {
    if (cuisineOptions) return cuisineOptions.map(name => [name, undefined]);
    const map = new Map<string, number>();
    restaurants.forEach(r => {
      (r.cuisine_types || []).forEach((c: any) => {
        const name = cuisineName(c) || t("Outro");
        map.set(name, (map.get(name) || 0) + 1);
      });
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [restaurants, cuisineOptions, t]);

  const filtersOnClient = Boolean(onFiltered);
  const filtered = useMemo(
    () => (filtersOnClient ? filterRestaurants(restaurants, filters) : restaurants),
    [restaurants, filters, filtersOnClient],
  );

  const onFilteredRef = React.useRef(onFiltered);
  React.useEffect(() => { onFilteredRef.current = onFiltered; });
  React.useEffect(() => {
    onFilteredRef.current?.(filtered);
  }, [filtered]);

  const activeCount = useMemo(() => {
    let c = 0;
    if (filters.cuisines.length > 0) c++;
    if (filters.priceMin != null || filters.priceMax != null) c++;
    if (filters.ratingMin != null) c++;
    if (filters.location.trim()) c++;
    return c;
  }, [filters]);

  // ponytail: notify parent whether any filter is active
  React.useEffect(() => {
    onActiveChange?.(activeCount > 0);
  }, [activeCount, onActiveChange]);

  const clearFilters = () => {
    setDraftVersion(version => version + 1);
    setFilters(DEFAULT_RESTAURANT_FILTERS);
  };
  const clearLocation = () => {
    setDraftVersion(version => version + 1);
    setFilters(f => ({ ...f, location: "" }));
  };

  if (variant === "mock") {
    const field = "mt-1.5 w-full min-h-[40px] rounded-[10px] border border-white/[0.08] bg-transparent px-2.5 text-sm text-white/90 placeholder:text-white/30 focus:outline-none focus:border-amber-500/50";
    const label = "block text-xs uppercase text-white/50";
    return (
      <div className="mb-3">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {availableCuisines.map(([name, count]) => {
            const on = filters.cuisines.includes(name);
            return (
              <button
                key={name}
                aria-pressed={on}
                onClick={() => setFilters(f => ({
                  ...f,
                  cuisines: on ? f.cuisines.filter(c => c !== name) : [...f.cuisines, name]
                }))}
                className={`min-h-[36px] rounded-full border px-3 text-[13px] ${on ? "border-amber-500/50 bg-amber-500/15 text-amber-300" : "border-white/[0.08] text-white/70 hover:bg-white/[0.05]"}`}
              >
                {name}{count != null && <span className="text-white/40"> {count}</span>}
              </button>
            );
          })}
          <button
            onClick={() => setShowFilters(!showFilters)}
            aria-expanded={showFilters}
            className={`ml-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-[13px] ${showFilters || activeCount > 0 ? "border-amber-500/50 bg-amber-500/15 text-amber-300" : "border-white/[0.08] text-white/70"}`}
          >
            <Icon name="ajustes" className="h-3.5 w-3.5" /> {t("Filtros")}{activeCount > 0 && ` (${activeCount})`}
          </button>
          {activeCount > 0 && (
            <button onClick={clearFilters} className="inline-flex min-h-[36px] items-center gap-1 text-xs text-white/50 hover:text-white/80">
              <Icon name="fechar" className="h-3 w-3" /> {t("Limpar")}
            </button>
          )}
          {rightSlot}
        </div>
        {showFilters && (
          <div className="mb-3 grid gap-3 rounded-[14px] border border-white/[0.08] bg-[#0c0c0c] p-3.5 [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
            <label className={label}>{t("Preço")}
              <span className="flex gap-1.5">
                <DraftInput key={`priceMin-${draftVersion}`} type="number" placeholder={t("Min")} value={String(filters.priceMin ?? "")} normalize={priceText} onCommit={text => setFilters(f => ({ ...f, priceMin: priceValue(text) }))} className={field} />
                <DraftInput key={`priceMax-${draftVersion}`} type="number" placeholder={t("Max")} value={String(filters.priceMax ?? "")} normalize={priceText} onCommit={text => setFilters(f => ({ ...f, priceMax: priceValue(text) }))} className={field} />
              </span>
            </label>
            <div className={label}>{t("Rating mínimo")}
              <div className="mt-1.5 flex gap-1" role="group" aria-label={t("Rating mínimo")}>
                {[1, 2, 3, 4, 5].map(r => (
                  <button
                    key={r}
                    aria-label={t("{count} estrelas ou mais", { count: r })}
                    aria-pressed={filters.ratingMin === r}
                    onClick={() => setFilters(f => ({ ...f, ratingMin: f.ratingMin === r ? null : r }))}
                    className="flex h-10 w-9 items-center justify-center"
                  >
                    <Icon name="estrela" className={`h-5 w-5 ${filters.ratingMin != null && r <= filters.ratingMin ? "fill-amber-400 text-amber-400" : "text-white/25"}`} />
                  </button>
                ))}
              </div>
            </div>
            <label className={label}>{t("Localização")}
              <DraftInput key={`location-${draftVersion}`} type="text" placeholder={t("Cidade, país...")} value={filters.location} onCommit={location => setFilters(f => ({ ...f, location }))} className={field} />
            </label>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mb-6 md:mb-8">
      {/* Filter toggle + stats */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl text-sm font-semibold transition-all duration-200 min-h-[48px] ${
            showFilters || activeCount > 0
              ? "bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/25"
              : "bg-white/[0.04] text-white/50 border border-white/[0.06] hover:bg-white/[0.08]"
          }`}
        >
          <Icon name="ajustes" className="h-4 w-4" />
          <span>{t("Filtros Avançados")}</span>
          {activeCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-amber-500 text-black text-[10px] font-bold flex items-center justify-center">{activeCount}</span>
          )}
          <Icon name="chevron-baixo" className={`h-3.5 w-3.5 transition-transform duration-200 ${showFilters ? "rotate-180" : ""}`} />
        </button>
        {/* NearbyBar: same row, right after the filters toggle (T41) */}
        {rightSlot}
        </div>
        <div className="flex items-center gap-3">
          {activeCount > 0 && (
            <button onClick={clearFilters} className="flex items-center gap-1.5 text-xs text-white/35 hover:text-white/60 transition-colors">
              <Icon name="fechar" className="h-3 w-3" />
              {t("Limpar")}
            </button>
          )}
          {onSortChange && (
            <select
              onChange={(e) => onSortChange(e.target.value as RestaurantSort)}
              value={sort ?? "random:asc"}
              aria-label={t("Ordenar")}
              className="px-2.5 py-1.5 rounded-full text-xs bg-white/[0.04] ring-1 ring-white/[0.1] text-white/70 [&>option]:bg-[#0a0a0a] [&>option]:text-white focus:outline-none"
            >
              <option value="random:asc">{t("Aleatório")}</option>
              <option value="name:asc">{t("Nome A-Z")}</option>
              <option value="name:desc">{t("Nome Z-A")}</option>
              <option value="rating:desc">{t("Rating (maior primeiro)")}</option>
              <option value="price:asc">{t("Preço ↑")}</option>
              <option value="price:desc">{t("Preço ↓")}</option>
              <option value="popularity:desc">{t("Populares")}</option>
            </select>
          )}
          <p className="text-sm text-white/30">
            <span className="text-white/60 font-medium">{totalRestaurants ?? filtered.length}</span>{' '}
            {t("restaurantes")}
          </p>
        </div>
      </div>

      {/* Filters panel */}
      {showFilters && (
        <div className="p-5 rounded-3xl bg-white/[0.02] border border-white/[0.06] space-y-5">
          {/* Cuisine filter */}
          {availableCuisines.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Icon name="refeicoes" className="h-4 w-4 text-amber-400/60" />
                <span className="text-[10px] text-white/30 uppercase tracking-[0.15em] font-medium">{t("Culinaria")}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {availableCuisines.map(([name, count]) => (
                  <button
                    key={name}
                    onClick={() => setFilters(f => ({
                      ...f,
                      cuisines: f.cuisines.includes(name) ? f.cuisines.filter(c => c !== name) : [...f.cuisines, name]
                    }))}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${
                      filters.cuisines.includes(name)
                        ? "bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/25"
                        : "bg-white/[0.04] text-white/45 border border-white/[0.06] hover:bg-white/[0.08]"
                    }`}
                  >
                    {name}{count != null && <span className="text-white/20 ml-0.5"> {count}</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Price filter */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Icon name="preco" className="h-4 w-4 text-orange-400/60" />
              <span className="text-[10px] text-white/30 uppercase tracking-[0.15em] font-medium">{t("Preço")}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                <Icon name="preco" className="h-3.5 w-3.5 text-white/25" />
                <DraftInput key={`priceMin-${draftVersion}`}
                  type="number"
                  placeholder={t("Min")}
                  value={String(filters.priceMin ?? "")}
                  normalize={priceText}
                  onCommit={text => setFilters(f => ({ ...f, priceMin: priceValue(text) }))}
                  className="w-14 bg-transparent text-sm text-white/80 placeholder:text-white/20 focus:outline-none"
                />
              </div>
              <span className="text-white/15">—</span>
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                <Icon name="preco" className="h-3.5 w-3.5 text-white/25" />
                <DraftInput key={`priceMax-${draftVersion}`}
                  type="number"
                  placeholder={t("Max")}
                  value={String(filters.priceMax ?? "")}
                  normalize={priceText}
                  onCommit={text => setFilters(f => ({ ...f, priceMax: priceValue(text) }))}
                  className="w-14 bg-transparent text-sm text-white/80 placeholder:text-white/20 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Rating filter */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Icon name="estrela" className="h-4 w-4 text-amber-400/60" />
              <span className="text-[10px] text-white/30 uppercase tracking-[0.15em] font-medium">{t("Rating mínimo")}</span>
            </div>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map(r => (
                <button
                  key={r}
                  onClick={() => setFilters(f => ({ ...f, ratingMin: f.ratingMin === r ? null : r }))}
                  className={`flex items-center gap-1 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                    filters.ratingMin === r
                      ? "bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/25"
                      : "bg-white/[0.04] text-white/45 border border-white/[0.06] hover:bg-white/[0.08]"
                  }`}
                >
                  {r}<Icon name="estrela" className="h-3 w-3" />
                </button>
              ))}
            </div>
          </div>



          {/* Location filter */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Icon name="pin" className="h-4 w-4 text-amber-400/60" />
              <span className="text-[10px] text-white/30 uppercase tracking-[0.15em] font-medium">{t("Localização")}</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
              <Icon name="pin" className="h-3.5 w-3.5 text-white/25" />
              <DraftInput key={`location-${draftVersion}`}
                type="text"
                placeholder={t("Cidade, pais...")}
                value={filters.location}
                onCommit={location => setFilters(f => ({ ...f, location }))}
                className="flex-1 bg-transparent text-sm text-white/80 placeholder:text-white/20 focus:outline-none"
              />
              {filters.location && (
                <button
                  onClick={clearLocation}
                  className="text-white/20 hover:text-white/50 transition-colors"
                >
                  <Icon name="fechar" className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
