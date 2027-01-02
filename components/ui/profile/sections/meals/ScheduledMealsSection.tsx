'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useScheduledMeals } from '@/hooks/data/useScheduledMeals';
import { useAuthUser } from '@/hooks/auth/useAuthUser';
import MealCard from './MealCard';
import MealSearchBar, { MealFilters } from './MealSearchBar';
import ToviLoader from "@/components/loading/ToviLoader";
import ToviSpinner from '@/components/loading/ToviSpinner';
import Icon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts/LanguageContext';

interface ScheduledMealsSectionProps {
  userId?: string;
  type?: 'all' | 'organized' | 'participating';
}

export default function ScheduledMealsSection({
  userId,
  type = 'all'
}: ScheduledMealsSectionProps) {
  const { t } = useLanguage();
  const { user } = useAuthUser();
  const isCurrentUser = !userId || userId === user?.id;

  // If viewing another user's profile, show organized and participating meals
  const mealType = isCurrentUser ? type : 'all';

  // Search state
  const [searchFilters, setSearchFilters] = useState<MealFilters>({
    searchQuery: '',
    dateFrom: '',
    dateTo: '',
    mealType: ''
  });

  const {
    meals,
    loading,
    hasMore,
    total,
    loadMore,
    updateParticipantStatus,
    downloadIcs
  } = useScheduledMeals({
    type: mealType,
    enabled: true,
    userId: isCurrentUser ? undefined : userId,
    searchQuery: searchFilters.searchQuery,
    dateFrom: searchFilters.dateFrom,
    dateTo: searchFilters.dateTo,
    mealType: searchFilters.mealType
  });

  // Count active filters
  const activeFiltersCount = useMemo(() => {
    return [
      searchFilters.searchQuery,
      searchFilters.dateFrom,
      searchFilters.dateTo,
      searchFilters.mealType
    ].filter(Boolean).length;
  }, [searchFilters]);

  const handleSearch = (filters: MealFilters) => {
    setSearchFilters(filters);
  };

  const handleClear = () => {
    setSearchFilters({
      searchQuery: '',
      dateFrom: '',
      dateTo: '',
      mealType: ''
    });
  };

  const handleAccept = (mealId: string) => {
    updateParticipantStatus(mealId, 'accepted');
  };

  const handleDecline = (mealId: string) => {
    updateParticipantStatus(mealId, 'declined');
  };

  const handleDownloadIcs = (mealId: string) => {
    downloadIcs(mealId);
  };

  const handleOpenGoogleCalendar = (link: string) => {
    window.open(link, '_blank');
  };

  const hasActiveSearch = activeFiltersCount > 0;

  if (loading && meals.length === 0) {
    return (
      <div className="space-y-4">
        {/* Search Bar */}
        <MealSearchBar
          onSearch={handleSearch}
          onClear={handleClear}
          activeFiltersCount={activeFiltersCount}
        />
        
        <div className="flex flex-col items-center justify-center py-12">
          <ToviLoader size="sm" />
          <p className="text-[var(--gray-500)] text-sm">{t("A carregar refeições agendadas...")}</p>
        </div>
      </div>
    );
  }

  if (meals.length === 0) {
    return (
      <div className="space-y-4">
        {/* Search Bar */}
        <MealSearchBar
          onSearch={handleSearch}
          onClear={handleClear}
          activeFiltersCount={activeFiltersCount}
        />
        
        <div className="flex flex-col items-center justify-center py-12 text-center">
          {hasActiveSearch ? (
            <>
              <div className="p-4 bg-[var(--gray-50)] rounded-full mb-4">
                <Icon name="sem-resultados" className="h-8 w-8 text-[var(--gray-400)]" />
              </div>
              <h3 className="text-lg font-semibold text-[var(--gray-900)] mb-2">
                {t("Nenhuma refeição encontrada")}
              </h3>
              <p className="text-[var(--gray-500)] text-sm max-w-sm">
                {t("Não foram encontradas refeições com os filtros selecionados. Tenta ajustar a tua pesquisa.")}
              </p>
            </>
          ) : (
            <>
              <div className="p-4 bg-[var(--amber-50)] rounded-full mb-4">
                <Icon name="calendario" className="h-8 w-8 text-[var(--amber-500)]" />
              </div>
              <h3 className="text-lg font-semibold text-[var(--gray-900)] mb-2">
                {t("Sem refeições agendadas")}
              </h3>
              <p className="text-[var(--gray-500)] text-sm max-w-sm">
                {isCurrentUser
                  ? t("Ainda não tens refeições agendadas. Agenda a tua próxima refeição num restaurante!")
                  : t("Este utilizador ainda não tem refeições agendadas.")}
              </p>
              {isCurrentUser && (
                <Link
                  href="/restaurants"
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[var(--amber-500)] text-black rounded-lg hover:bg-[var(--amber-600)] transition-colors text-sm font-medium"
                >
                  <Icon name="mais" className="h-4 w-4" />
                  {t("Agendar refeição")}
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <MealSearchBar
        onSearch={handleSearch}
        onClear={handleClear}
        activeFiltersCount={activeFiltersCount}
      />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Icon name="restaurantes" className="h-5 w-5 text-[var(--amber-500)]" />
          <h2 className="text-lg font-semibold text-[var(--gray-900)]">
            {t("Refeições Agendadas")}
          </h2>
        </div>
        <span className="text-sm text-[var(--gray-500)]">{total} {total !== 1 ? t("refeições") : t("refeição")}</span>
      </div>

      {/* Meals List */}
      <div className="space-y-4">
        {meals.map((meal) => (
          <MealCard
            key={meal.id}
            meal={{
              id: meal.id,
              mealDate: meal.mealDate,
              mealTime: meal.mealTime,
              mealType: meal.mealType,
              durationMinutes: meal.durationMinutes,
              isOrganizer: meal.isOrganizer,
              participantStatus: meal.participantStatus,
              restaurant: meal.restaurant,
              organizer: meal.organizer,
              participants: meal.participants,
              googleCalendarLink: meal.googleCalendarLink
            } as any}
            onAccept={handleAccept}
            onDecline={handleDecline}
            onDownloadIcs={handleDownloadIcs}
            onOpenGoogleCalendar={handleOpenGoogleCalendar}
          />
        ))}
      </div>

      {/* Load More */}
      {hasMore && (
        <div className="flex justify-center pt-4">
          <button
            onClick={loadMore}
            disabled={loading}
            className="px-6 py-2.5 bg-[var(--amber-500)] text-white rounded-lg hover:bg-[var(--amber-600)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium text-sm"
          >
            {loading ? (
              <span className="flex items-center space-x-2">
                <ToviSpinner className="h-4 w-4" />
                <span>{t("A carregar...")}</span>
              </span>
            ) : (
              t("Carregar mais")
            )}
          </button>
        </div>
      )}
    </div>
  );
}