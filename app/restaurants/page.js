'use client';

import React, { Suspense, useEffect } from 'react';
import Link from 'next/link';
import { FiltersProvider } from '@/contexts';
import ErrorState from '@/components/ui/ErrorState';
import EmptyState from '@/components/ui/EmptyState';
import { logError } from '@/utils/logger';
import { RANDOM_SORT, usePaginatedRestaurants } from '@/hooks/restaurants/usePaginatedRestaurants';
import { useCuisineOptions } from '@/hooks/restaurants/useCuisineOptions';
import { useAuthUser } from '@/hooks/auth/useAuthUser';
import { restaurantFilterFields, restaurantSortField } from '@/hooks/restaurants/restaurantFilterState';
import { useUrlState } from '@/hooks/navigation/useUrlState';
import { useSearchParams } from 'next/navigation';
import { usePageTitle } from '@/hooks/usePageTitle';
import { trackEvent, Events } from '@/utils/analytics';

import dynamic from 'next/dynamic';
import { RestaurantGrid } from '@/components/ui/RestaurantList/RestaurantGrid';

import { useNearbyView } from '@/hooks/restaurants/useNearbyView';

import Skeleton from '@/components/ui/Skeleton';
import Icon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts/LanguageContext';
import RestaurantsSkeleton from '@/components/skeletons/RestaurantsSkeleton';

const HeroRestaurantCard = dynamic(() => import('@/components/ui/RestaurantList/HeroRestaurantCard'));
const RestaurantFilters = dynamic(() => import('@/components/ui/Filters/RestaurantFilters'));
const NearbyBar = dynamic(() => import('@/components/ui/Nearby/NearbyBar'));

const sortSchema = { sort: restaurantSortField };

function RestaurantsContent() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get('search');
  usePageTitle('Explorar Restaurantes - FoodLister');

  const [filters, setFilters] = useUrlState(restaurantFilterFields);
  const [{ sort }, setSort] = useUrlState(sortSchema);
  const hasFilters = Boolean(searchQuery)
    || filters.cuisines.length > 0
    || filters.priceMin != null
    || filters.priceMax != null
    || filters.ratingMin != null
    || Boolean(filters.location);
  const cuisineOptions = useCuisineOptions();

  const handleFiltersChange = (update) => setFilters((current) => {
    const f = typeof update === 'function' ? update(current) : update;
    const isCleared = !f.cuisines.length && f.priceMin == null && f.priceMax == null && f.ratingMin == null && !f.location;
    trackEvent(isCleared ? Events.FILTER_CLEARED : Events.FILTER_APPLIED, {
      cuisines: f.cuisines.length ? f.cuisines.join(',') : undefined,
      price_min: f.priceMin ?? undefined,
      price_max: f.priceMax ?? undefined,
      rating_min: f.ratingMin ?? undefined,
      location: f.location || undefined,
    });
    return f;
  });
  const { user } = useAuthUser();
  const [sortBy, sortDirection] = sort.split(':');
  const { restaurants, loading, error, hasNext, total, loadingMore, loadMore, reshuffle, reload } = usePaginatedRestaurants({
    searchQuery,
    filters,
    sortBy,
    sortDirection,
  });

  useEffect(() => {
    if (error) logError('Restaurants load failed', error);
  }, [error]);
  const handleSortChange = (next) => {
    if (next.startsWith(RANDOM_SORT) && sortBy !== RANDOM_SORT) reshuffle();
    setSort({ sort: next });
  };
  const nearby = useNearbyView();

  return (
    <main className="min-h-page bg-[var(--background)]">
      {loading ? (
        <RestaurantsSkeleton />
      ) : (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
          <h1 className="sr-only">{t('Restaurantes')}</h1>
          <HeroRestaurantCard />

          <div className="mb-6 md:mb-8 space-y-3">
            <RestaurantFilters
              cuisineOptions={cuisineOptions.map((c) => c.name)}
              totalRestaurants={total}
              filters={filters}
              sort={sort}
              onFiltersChange={handleFiltersChange}
              onSortChange={handleSortChange}
              rightSlot={
                <>
                  <NearbyBar
                    active={nearby.active}
                    onToggle={nearby.toggle}
                    radius={nearby.radius}
                    onRadius={nearby.changeRadius}
                    loading={nearby.loading}
                    error={nearby.error}
                    locationError={nearby.locationError}
                  />
                  {nearby.active && nearby.meta && (
                    <span className="text-xs text-white/40">{t('{count} restaurantes a {radius_km} km', { count: nearby.meta.count, radius_km: nearby.meta.radius_km })}</span>
                  )}
                </>
              }
            />
          </div>

          {(nearby.active && (nearby.restaurants?.length || nearby.error)) ? (
            <div className="space-y-6">
              {nearby.loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {Array.from({ length: 12 }).map((_, i) => <Skeleton key={i} variant="restaurant-card" />)}
                </div>
              ) : nearby.error ? (
                <div className="text-center py-12 text-white/40">{nearby.error}</div>
              ) : (
                <>
                  <RestaurantGrid restaurants={nearby.restaurants} searchQuery={searchQuery} />
                  <p className="text-center text-sm text-white/30 py-6">{nearby.restaurants.length}{' '}{t('restaurantes')}</p>
                </>
              )}
            </div>
          ) : restaurants.length > 0 ? (
            <>
              <RestaurantGrid
                restaurants={restaurants}
                searchQuery={searchQuery}
                hasMore={hasNext}
                loadingMore={loadingMore}
                onLoadMore={loadMore}
              />
              <p className="text-center text-sm text-white/30 py-6">
                {total}{' '}{t('restaurantes')}
              </p>
            </>
          ) : error ? (
            <ErrorState
              title={t('Não conseguimos carregar os restaurantes')}
              description="Verifica a tua ligação e tenta de novo."
              onRetry={reload}
            />
          ) : (
            <EmptyState
              mascot={hasFilters ? 'a-pensar' : 'a-dormir'}
              title={hasFilters ? t('Sem resultados') : t('Ainda não há restaurantes')}
              description={hasFilters
                ? 'Não encontramos restaurantes que correspondam aos teus filtros.'
                : 'Explora o mapa ou cria o primeiro restaurante da tua zona.'}
              action={hasFilters ? (
                <Link href="/restaurants" className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/[0.03] border border-white/[0.08] text-[var(--foreground)] font-medium rounded-full hover:bg-white/[0.06] transition-colors">
                  {t('Limpar filtros')}
                </Link>
              ) : (
                <Link href="/restaurants/create" className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--primary)] text-black font-semibold rounded-full hover:bg-[var(--primary-hover)] transition-colors">
                  {t('Criar restaurante')}
                </Link>
              )}
            />
          )}
        </div>
      )}

      {/* Floating Action Button */}
      {user && (
        <div className="fab-enter fixed bottom-20 md:bottom-8 right-4 md:right-8 z-40" style={{ animationDelay: '1s' }}>
          <Link
            href="/restaurants/create"
            className="w-14 h-14 rounded-full bg-[var(--primary)] text-black flex items-center justify-center shadow-lg hover:bg-[var(--primary-hover)] transition-colors fab-glow"
            title={t("Criar restaurante")}
          >
            <Icon name="mais" className="w-6 h-6" />
          </Link>
        </div>
      )}
    </main>
  );
}

export default function RestaurantsPage() {
  return (
    <FiltersProvider>
      <Suspense fallback={<div className="min-h-page bg-[var(--background)]"><RestaurantsSkeleton /></div>}>
        <RestaurantsContent />
      </Suspense>
    </FiltersProvider>
  );
}
