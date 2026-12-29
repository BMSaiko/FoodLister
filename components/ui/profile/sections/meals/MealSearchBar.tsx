'use client';

import React, { useState, useEffect } from 'react';
import Icon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts';
import { localeForLang } from '@/libs/languages';

interface MealSearchBarProps {
  onSearch: (filters: MealFilters) => void;
  onClear: () => void;
  activeFiltersCount: number;
}

export interface MealFilters {
  searchQuery: string;
  dateFrom: string;
  dateTo: string;
  mealType: string;
}

export default function MealSearchBar({ onSearch, onClear, activeFiltersCount }: MealSearchBarProps) {
  const { lang, t } = useLanguage();
  const mealTypes = [
    { value: '', label: t("Todos os tipos") },
    { value: 'pequeno-almoco', label: `☕ ${t("Pequeno Almoço")}` },
    { value: 'almoco', label: `🍽️ ${t("Almoço")}` },
    { value: 'brunch', label: `🥐 ${t("Brunch")}` },
    { value: 'lanche', label: `🍪 ${t("Lanche")}` },
    { value: 'jantar', label: `🍽️ ${t("Jantar")}` },
    { value: 'ceia', label: `🌙 ${t("Ceia")}` }
  ];
  const [filters, setFilters] = useState<MealFilters>({
    searchQuery: '',
    dateFrom: '',
    dateTo: '',
    mealType: ''
  });

  const [showFilters, setShowFilters] = useState(false);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      onSearch(filters);
    }, 300);

    return () => clearTimeout(timer);
  }, [filters.searchQuery]);

  const handleInputChange = (field: keyof MealFilters, value: string) => {
    const newFilters = { ...filters, [field]: value };
    setFilters(newFilters);
    
    // Apply immediately for non-text fields
    if (field !== 'searchQuery') {
      onSearch(newFilters);
    }
  };

  const handleClearAll = () => {
    const clearedFilters: MealFilters = {
      searchQuery: '',
      dateFrom: '',
      dateTo: '',
      mealType: ''
    };
    setFilters(clearedFilters);
    onClear();
  };

  const hasActiveFilters = filters.searchQuery || filters.dateFrom || filters.dateTo || filters.mealType;

  return (
    <div className="space-y-3">
      {/* Main Search Bar */}
      <div className="flex flex-col sm:flex-row gap-2">
        {/* Search Input */}
        <div className="relative flex-1">
          <Icon name="pesquisa" className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--gray-500)]" />
          <input
            type="text"
            placeholder={t("Pesquisar por restaurante...")}
            value={filters.searchQuery}
            onChange={(e) => handleInputChange('searchQuery', e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[var(--card-bg)] border border-[var(--gray-200)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--amber-500)] focus:border-transparent placeholder-[var(--gray-400)]"
          />
          {filters.searchQuery && (
            <button
              onClick={() => handleInputChange('searchQuery', '')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:bg-[var(--background-secondary)]"
            >
              <Icon name="fechar" className="h-3.5 w-3.5 text-[var(--gray-500)]" />
            </button>
          )}
        </div>

        {/* Filter Toggle Button */}
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
            showFilters || hasActiveFilters
              ? 'bg-[var(--amber-500)] text-white hover:bg-[var(--amber-600)]'
              : 'bg-[var(--card-bg)] border border-[var(--gray-200)] text-[var(--gray-300)] hover:bg-[var(--background-secondary)]'
          }`}
        >
          <Icon name="filtros" className="h-4 w-4" />
          <span className="hidden sm:inline">{t("Filtros")}</span>
          {activeFiltersCount > 0 && (
            <span className="flex items-center justify-center min-w-[20px] h-5 px-1.5 bg-[var(--card-bg)] text-[var(--amber-600)] rounded-full text-xs font-bold">
              {activeFiltersCount}
            </span>
          )}
        </button>
      </div>

      {/* Extended Filters */}
      {showFilters && (
        <div className="bg-[var(--background-secondary)] rounded-lg p-4 space-y-3 border border-[var(--gray-100)]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Date From */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--gray-500)] flex items-center gap-1.5">
                <Icon name="calendario" className="h-3.5 w-3.5" />
                {t("Data início")}
              </label>
              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => handleInputChange('dateFrom', e.target.value)}
                className="w-full px-3 py-2 bg-[var(--card-bg)] border border-[var(--gray-200)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--amber-500)] focus:border-transparent"
              />
            </div>

            {/* Date To */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--gray-500)] flex items-center gap-1.5">
                <Icon name="calendario" className="h-3.5 w-3.5" />
                {t("Data fim")}
              </label>
              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) => handleInputChange('dateTo', e.target.value)}
                className="w-full px-3 py-2 bg-[var(--card-bg)] border border-[var(--gray-200)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--amber-500)] focus:border-transparent"
              />
            </div>
          </div>

          {/* Meal Type Dropdown */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--gray-500)] flex items-center gap-1.5">
              <Icon name="restaurantes" className="h-3.5 w-3.5" />
              {t("Tipo de refeição")}
            </label>
            <select
              value={filters.mealType}
              onChange={(e) => handleInputChange('mealType', e.target.value)}
              className="w-full px-3 py-2 bg-[var(--card-bg)] border border-[var(--gray-200)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--amber-500)] focus:border-transparent"
            >
              {mealTypes.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          {/* Clear Button */}
          {hasActiveFilters && (
            <div className="flex justify-end pt-2 border-t border-[var(--gray-200)]">
              <button
                onClick={handleClearAll}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-[var(--gray-500)] hover:text-[var(--gray-200)] hover:bg-[var(--background-secondary)] rounded-lg transition-colors"
              >
                <Icon name="fechar" className="h-3.5 w-3.5" />
                {t("Limpar filtros")}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Active Filter Chips */}
      {hasActiveFilters && (
        <div className="flex flex-wrap gap-2">
          {filters.searchQuery && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--amber-100)] text-[var(--amber-800)]">
              {t("Restaurante:")} {filters.searchQuery}
              <button
                onClick={() => handleInputChange('searchQuery', '')}
                className="p-0.5 rounded-full hover:bg-[var(--amber-200)]"
              >
                <Icon name="fechar" className="h-3 w-3" />
              </button>
            </span>
          )}
          {filters.dateFrom && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--blue-100)] text-[var(--blue-800)]">
              {t("Desde:")} {new Date(filters.dateFrom).toLocaleDateString(localeForLang(lang))}
              <button
                onClick={() => handleInputChange('dateFrom', '')}
                className="p-0.5 rounded-full hover:bg-[var(--blue-200)]"
              >
                <Icon name="fechar" className="h-3 w-3" />
              </button>
            </span>
          )}
          {filters.dateTo && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--blue-100)] text-[var(--blue-800)]">
              {t("Até:")} {new Date(filters.dateTo).toLocaleDateString(localeForLang(lang))}
              <button
                onClick={() => handleInputChange('dateTo', '')}
                className="p-0.5 rounded-full hover:bg-[var(--blue-200)]"
              >
                <Icon name="fechar" className="h-3 w-3" />
              </button>
            </span>
          )}
          {filters.mealType && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--green-100)] text-[var(--green-800)]">
              {mealTypes.find((type) => type.value === filters.mealType)?.label}
              <button
                onClick={() => handleInputChange('mealType', '')}
                className="p-0.5 rounded-full hover:bg-[var(--green-200)]"
              >
                <Icon name="fechar" className="h-3 w-3" />
              </button>
            </span>
          )}
        </div>
      )}
    </div>
  );
}