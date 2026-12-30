'use client';

import React from 'react';
import ToviLoader from "@/components/loading/ToviLoader";
import { useLanguage } from '@/contexts';

interface RestaurantSkeletonLoaderProps {
  count?: number;
  showProgress?: boolean;
  message?: string;
}

const RestaurantSkeletonLoader: React.FC<RestaurantSkeletonLoaderProps> = ({
  count = 12, // Default to loading all expected restaurants at once
  showProgress = true,
  message
}) => {
  const { t } = useLanguage();
  return (
    <div className="space-y-6">
      {/* Loading message with progress indicator */}
      {showProgress && (
        <div className="text-center py-4">
          <div className="flex items-center justify-center gap-3 text-[var(--amber-600)]">
            <ToviLoader size="sm" />
            <span className="text-lg font-medium">{message ?? t('Carregando todos os restaurantes...')}</span>
          </div>
          <p className="text-sm text-[var(--gray-500)] mt-2">
            {t('Por favor, aguarde enquanto carregamos todos os restaurantes...')}
          </p>
        </div>
      )}

      {/* Restaurant grid skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4 sm:gap-6">
        {Array.from({ length: count }, (_, index) => (
          <div
            key={index}
            className="bg-[var(--white)] rounded-xl shadow-md overflow-hidden animate-pulse"
          >
            {/* Image skeleton */}
            <div className="h-72 sm:h-80 lg:h-96 bg-[var(--gray-300)]"></div>
            
            {/* Content skeleton */}
            <div className="p-4 space-y-3">
              {/* Restaurant name */}
              <div className="h-6 bg-[var(--gray-300)] rounded w-3/4"></div>
              
              {/* Rating and metadata */}
              <div className="flex items-center gap-2">
                <div className="h-4 bg-[var(--gray-300)] rounded w-16"></div>
                <div className="h-4 bg-[var(--gray-300)] rounded w-20"></div>
                <div className="h-4 bg-[var(--gray-300)] rounded w-16"></div>
              </div>
              
              {/* Description */}
              <div className="h-4 bg-[var(--gray-300)] rounded w-full"></div>
              <div className="h-4 bg-[var(--gray-300)] rounded w-2/3"></div>
              
              {/* Badges */}
              <div className="flex flex-wrap gap-2">
                <div className="h-6 bg-[var(--gray-300)] rounded-full w-16"></div>
                <div className="h-6 bg-[var(--gray-300)] rounded-full w-20"></div>
                <div className="h-6 bg-[var(--gray-300)] rounded-full w-12"></div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Additional loading indicators */}
      {showProgress && (
        <div className="text-center text-sm text-[var(--gray-500)]">
          <p>{t('Isto pode levar alguns segundos dependendo da quantidade de restaurantes...')}</p>
        </div>
      )}
    </div>
  );
};

export default RestaurantSkeletonLoader;
