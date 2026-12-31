
import React from 'react';
import Icon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts/LanguageContext';

interface FilterStatsProps {
  activeFilters: boolean;
  totalRestaurants: number;
  filteredCount: number;
}

export const FilterStats = React.memo<FilterStatsProps>(({ activeFilters, totalRestaurants, filteredCount }) => {
  const { t } = useLanguage();
  if (!activeFilters) return null;

  return (
    <div className="text-sm text-[var(--foreground-muted)] mb-4 flex items-center">
      <Icon name="filtros" className="h-3 w-3 mr-1 text-[var(--primary)]" />
      <span>
        {t("A mostrar {count} de {total} restaurantes", { count: filteredCount, total: totalRestaurants })}
      </span>
    </div>
  );
});
