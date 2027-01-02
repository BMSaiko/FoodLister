// components/pages/EditRestaurant.jsx
// Refactored: Now uses shared RestaurantForm component
"use client";

import React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthUser } from '@/hooks/auth/useAuthUser';
import { toast } from 'react-toastify';
import useAppNavigation from '@/hooks/navigation/useAppNavigation';
import RestaurantForm from '@/components/restaurant/RestaurantForm';
import ToviLoader from "@/components/loading/ToviLoader";
import { useLanguage } from '@/contexts/LanguageContext';

// Auth guard component
function AuthGuard({ children }) {
  const { user, loading } = useAuthUser();
  const { t } = useLanguage();
  const router = useRouter();

  React.useEffect(() => {
    if (!loading && !user) {
      toast.error(t('Precisas de estar logado para editares restaurantes.'), {
        position: "top-center",
        autoClose: 3000
      });
      router.push('/auth/signin');
    }
  }, [user, loading, router, t]);

  if (loading) {
    return (
      <div className="min-h-page bg-[var(--background-secondary)] flex items-center justify-center">
        <ToviLoader size="sm" />
      </div>
    );
  }

  if (!user) return null;

  return children;
}

export default function EditRestaurant({ restaurantId }) {
  const { navigate } = useAppNavigation();
  const searchParams = useSearchParams();

  // Get back URL from params
  const getBackUrl = () => {
    const source = searchParams.get('source');
    const userId = searchParams.get('userId');
    const tab = searchParams.get('tab');

    if (source === 'profile' && userId) {
      const profileUrl = `/users/${userId}`;
      const baseUrl = tab ? `${profileUrl}?tab=${tab}` : profileUrl;
      return restaurantId ? `${baseUrl}&restaurantId=${restaurantId}` : baseUrl;
    }
    
    return `/restaurants/${restaurantId}`;
  };

  const getBackLabel = () => {
    const source = searchParams.get('source');
    return source === 'profile' ? 'Voltar para Perfil do Utilizador' : 'Voltar para Detalhes do Restaurante';
  };

  return (
    <AuthGuard>
      <RestaurantForm
        restaurantId={restaurantId}
        backUrl={getBackUrl()}
        backLabel={getBackLabel()}
        onSuccess={() => navigate(getBackUrl())}
      />
    </AuthGuard>
  );
}