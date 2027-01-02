'use client';

import React, { useEffect, useRef, useCallback } from 'react';
import { useProfileRestaurants } from '@/hooks/users/useProfileRestaurants';
import { useDeleteRestaurant } from '@/hooks/restaurants/useDeleteRestaurant';
import { useShare } from '@/hooks/utilities/useShare';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import RestaurantCard from './RestaurantCard';
import Skeleton from '@/components/ui/Skeleton';
import SkeletonStatus from '@/components/skeletons/SkeletonStatus';
import { useScrollLock } from '@/utils/scrollLock';
import Icon from '@/components/ui/icons/Icon';
import useAppNavigation from '@/hooks/navigation/useAppNavigation';
import { useLanguage } from '@/contexts';

interface UserRestaurantsSectionProps {
  userId: string;
  isAdmin?: boolean;
  initialTotal: number;
  isOwnProfile: boolean;
}

const UserRestaurantsSection: React.FC<UserRestaurantsSectionProps> = ({
  userId,
  initialTotal,
  isOwnProfile,
  isAdmin = false
}) => {
  const { restaurants, complete, loading, loadingAll, error, loadAll } = useProfileRestaurants(userId);
  const total = complete ? restaurants.length : Math.max(initialTotal, restaurants.length);
  const containerRef = useRef<HTMLDivElement>(null);
  const askedForAll = useRef(false);
  const scrolledTo = useRef<string | null>(null);

  useScrollLock(loadingAll);

  const { deleteRestaurant } = useDeleteRestaurant();
  const { share } = useShare();
  const { navigate } = useAppNavigation();
  const { t } = useLanguage();

  const handleShareRestaurant = async (restaurantId: string, restaurantName: string) => {
    await share({
      title: restaurantName,
      text: t('Vê o restaurante "{name}" no FoodLister!', { name: restaurantName }),
      url: `/restaurants/${restaurantId}`,
    });
  };

  const handleDeleteRestaurant = (restaurantId: string, restaurantName: string) => {
    if (!confirm(t('Tens a certeza que desejas eliminar o restaurante "{name}"? Esta ação não pode ser desfeita.', { name: restaurantName }))) {
      return;
    }
    deleteRestaurant(restaurantId);
  };

  // Scroll to specific restaurant after navigation from edit
  const scrollToRestaurant = useCallback((restaurantId: string) => {
    if (!containerRef.current) return;

    // Wait for DOM to be ready and then scroll
    const scrollToElement = () => {
      const restaurantElement = containerRef.current?.querySelector(`[data-restaurant-id="${restaurantId}"]`);
      if (restaurantElement) {
        restaurantElement.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        });
        // Add a temporary highlight effect
        restaurantElement.classList.add('ring-2', 'ring-[var(--amber-500)]', 'ring-opacity-50', 'rounded-lg');
        setTimeout(() => {
          restaurantElement.classList.remove('ring-2', 'ring-[var(--amber-500)]', 'ring-opacity-50', 'rounded-lg');
        }, 3000);
        return true;
      }
      return false;
    };

    // Try to scroll immediately
    if (scrollToElement()) return;

    // If element not found, wait a bit and try again
    setTimeout(() => {
      if (scrollToElement()) return;
      
      // If still not found, wait longer (for lazy loading or dynamic content)
      setTimeout(() => {
        scrollToElement();
      }, 500);
    }, 100);
  }, []);

  useEffect(() => {
    if (loading || loadingAll) return;
    const wanted = new URLSearchParams(window.location.search).get('restaurantId');
    const found = restaurants.some(({ id }) => id === wanted);

    if (!complete && !askedForAll.current && (restaurants.length === 0 || (wanted && !found))) {
      askedForAll.current = true;
      void loadAll();
      return;
    }
    if (!wanted || !found || scrolledTo.current === wanted) return;
    const timer = setTimeout(() => {
      scrolledTo.current = wanted;
      scrollToRestaurant(wanted);
    }, 100);
    return () => clearTimeout(timer);
  }, [restaurants, complete, loading, loadingAll, loadAll, scrollToRestaurant]);

  if (loadingAll || loading) {
    return (
      <SkeletonStatus text={t('A carregar restaurantes...')}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} variant="restaurant-card" />
          ))}
        </div>
      </SkeletonStatus>
    );
  }

  if (restaurants.length > 0) {
    return (
      <div className="space-y-6" ref={containerRef}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {restaurants.map((restaurant) => (
            <RestaurantCard
              key={restaurant.id}
              restaurant={restaurant}
              isOwnRestaurant={isOwnProfile}
              isAdmin={isAdmin}
              onEdit={() => {
                // Navigate to edit page with back navigation parameters
                const currentUserId = window.location.pathname.split('/')[2];
                const currentTab = new URLSearchParams(window.location.search).get('tab') || 'restaurants';
                const editUrl = `/restaurants/${restaurant.id}/edit?source=profile&userId=${currentUserId}&tab=${currentTab}&restaurantId=${restaurant.id}`;
                navigate(editUrl);
              }}
              onDelete={() => {
                handleDeleteRestaurant(restaurant.id, restaurant.name);
              }}
              onShare={() => {
                handleShareRestaurant(restaurant.id, restaurant.name);
              }}
            />
          ))}
        </div>


        {/* Total Count - Always show if we have a total count */}
        {total > 0 && (
        <div className="text-center text-[var(--gray-500)] text-sm ios-safe-padding-top">
          {t('A mostrar {shown} de {total} restaurantes', { shown: restaurants.length, total })}
          </div>
        )}
      </div>
    );
  }

  // Show empty state if no restaurants and not loading
  if (!error) {
    return (
      <EmptyState
        title={isOwnProfile ? t('Ainda não adicionaste restaurantes') : t('Este utilizador ainda não adicionou restaurantes')}
        description={isOwnProfile
          ? 'Começa a explorar e adiciona os teus restaurantes favoritos.'
          : 'Os restaurantes adicionados por este utilizador aparecem aqui.'}
        action={
          <button type="button" onClick={() => navigate('/restaurants')} className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--primary)] text-black font-semibold rounded-full hover:bg-[var(--primary-hover)] transition-colors">
            <Icon name="restaurantes" className="h-4 w-4" />
            {t('Explorar restaurantes')}
          </button>
        }
      />
    );
  }

  return (
    <ErrorState
      title={t('Não conseguimos carregar os restaurantes')}
      description="Verifica a tua ligação e tenta de novo."
      onRetry={() => void loadAll()}
    />
  );
};

export default UserRestaurantsSection;
