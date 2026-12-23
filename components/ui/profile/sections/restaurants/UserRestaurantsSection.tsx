import React, { useEffect, useRef, useCallback } from 'react';
import { useApiClient } from '@/hooks/auth/useApiClient';
import { useProfileRestaurants } from '@/hooks/users/useProfileRestaurants';
import { toast } from 'react-toastify';
import { useShare } from '@/hooks/utilities/useShare';
import { SkeletonLoader, EmptyState } from '../shared';
import RestaurantCard from './RestaurantCard';
import RestaurantSkeletonLoader from './RestaurantSkeletonLoader';
import { useScrollLock } from '@/utils/scrollLock';
import Icon from '@/components/ui/icons/Icon';
import useAppNavigation from '@/hooks/navigation/useAppNavigation';
import { useAfterWrite } from '@/hooks/data/useAfterWrite';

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
  const { restaurants, complete, loading, loadingAll, error, loadAll, remove } = useProfileRestaurants(userId);
  const total = complete ? restaurants.length : Math.max(initialTotal, restaurants.length);
  const containerRef = useRef<HTMLDivElement>(null);
  const askedForAll = useRef(false);
  const scrolledTo = useRef<string | null>(null);

  useScrollLock(loadingAll);

  const { del: deleteRequest } = useApiClient();
  const afterWrite = useAfterWrite();
  const { share } = useShare();
  const { navigate } = useAppNavigation();

  const handleShareRestaurant = async (restaurantId: string, restaurantName: string) => {
    await share({
      title: restaurantName,
      text: `Vê o restaurante "${restaurantName}" no FoodLister!`,
      url: `/restaurants/${restaurantId}`,
    });
  };

  const handleDeleteRestaurant = async (restaurantId: string, restaurantName: string) => {
    if (!confirm(`Tem certeza que deseja eliminar o restaurante "${restaurantName}"? Esta ação não pode ser desfeita.`)) {
      return;
    }

    try {
      const response = await deleteRequest(`/api/restaurants/${restaurantId}`);
      const data = await response.json();

      if (response.ok) {
        toast.success('Restaurante eliminado com sucesso!');
        await remove(restaurantId);
        void afterWrite('restaurant');
      } else {
        toast.error(data.error || 'Erro ao eliminar o restaurante');
      }
    } catch (error) {
      console.error('Error deleting restaurant:', error);
      toast.error('Erro ao eliminar o restaurante. Tente novamente.');
    }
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

  if (loadingAll) {
    return (
      <RestaurantSkeletonLoader
        count={total || 12}
        showProgress={true}
        message="Carregando todos os restaurantes..."
      />
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonLoader type="restaurant" count={4} />
      </div>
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
          Mostrando {restaurants.length} de {total} restaurantes
          </div>
        )}
      </div>
    );
  }

  // Show empty state if no restaurants and not loading
  if (!error) {
    return (
      <EmptyState
        icon={<Icon name="restaurantes" className="h-8 w-8 text-[var(--gray-400)]" />}
        title="Nenhum restaurante encontrado"
        description={isOwnProfile 
          ? 'Você ainda não adicionou nenhum restaurante. Comece a explorar e adicionar seus restaurantes favoritos!'
          : 'Este usuário ainda não adicionou nenhum restaurante.'
        }
        action={isOwnProfile ? {
          label: 'Explorar restaurantes',
          onClick: () => navigate('/restaurants'),
          icon: <Icon name="restaurantes" className="h-4 w-4" />
        } : undefined}
      />
    );
  }

  return (
    <div className="text-center py-8">
      <div className="text-6xl mb-4">⚠️</div>
      <h3 className="text-lg font-semibold text-[var(--gray-800)] mb-2">Erro ao carregar restaurantes</h3>
      <p className="text-[var(--gray-600)] mb-4">{error}</p>
      <button
        onClick={() => void loadAll()}
        className="bg-[var(--amber-500)] text-white px-6 py-2 rounded-lg hover:bg-[var(--amber-600)] transition-colors"
      >
        Tentar Novamente
      </button>
    </div>
  );
};

export default UserRestaurantsSection;
