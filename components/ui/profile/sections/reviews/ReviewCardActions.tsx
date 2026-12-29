// components/ui/profile/sections/ReviewCardActions.tsx
"use client";

import { TooltipFast } from "@/components/ui/Tooltip";
import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { useModal } from '@/contexts/ModalContext';
import { useLanguage } from '@/contexts/LanguageContext';
import ToviSpinner from '@/components/loading/ToviSpinner';
import Icon from '@/components/ui/icons/Icon';

interface ReviewCardActionsProps {
  review: {
    id: string;
    restaurant: {
      id: string;
      name: string;
      location?: string;
      latitude?: number;
      longitude?: number;
      source_url?: string;
    };
  };
  isOwnReview: boolean;
  onShare?: (e: React.MouseEvent) => void;
  className?: string;
}

const ReviewCardActions: React.FC<ReviewCardActionsProps> = ({ 
  review, 
  isOwnReview,
  onShare,
  className = ''
}) => {
  const { openMapModal } = useModal();
  const { t } = useLanguage();
  const [isSharing, setIsSharing] = useState(false);
  const restaurant = review.restaurant || null;

  const handleOpenMapModal = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!restaurant) return;

    if (restaurant.location || (restaurant.latitude && restaurant.longitude)) {
      openMapModal({
        location: restaurant.location || '',
        latitude: restaurant.latitude,
        longitude: restaurant.longitude,
        source_url: restaurant.source_url
      });
    }
  };

  const handleShareReview = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    setIsSharing(true);
    
    try {
      const restaurantId = restaurant?.id;
      const restaurantName = restaurant?.name || t("Restaurante");
      const reviewUrl = `${window.location.origin}/restaurants/${restaurantId}?review=${review.id}`;

      if (navigator.share && !navigator.userAgent.includes('Firefox')) {
        try {
          await navigator.share({
            title: t("Avaliação de {name} - FoodList", { name: restaurantName }),
            text: t("Confira minha avaliação deste restaurante no FoodList!"),
            url: reviewUrl,
          });
        } catch {
          // Fallback to clipboard if share fails
          await navigator.clipboard.writeText(reviewUrl);
          toast.success(t("Link da avaliação copiado!"));
        }
      } else {
        await navigator.clipboard.writeText(reviewUrl);
        toast.success(t("Link da avaliação copiado!"));
      }
      
      if (onShare) {
        onShare(e);
      }
    } catch {
      toast.error(t("Erro ao compartilhar avaliação"));
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <div className={`absolute top-3 right-3 flex flex-col gap-2 ${className}`}>
      {/* Map Button - Available for all users */}
      {restaurant?.location && (
        <TooltipFast content={t("Abrir mapa")}>
<button
          onClick={handleOpenMapModal}
          className="bg-white/[0.08] hover:bg-white/[0.12] p-2 rounded-full transition-all duration-200 hover:shadow-lg flex items-center justify-center gap-1"
          aria-label={t("Abrir mapa")}
        >
          <Icon name="pin" className="h-4 w-4 text-gray-600" />
          <span className="text-xs font-medium hidden sm:inline text-gray-600">{t("Mapa")}</span>
        </button>
</TooltipFast>
      )}

      {/* Share Button - Available for all users */}
      <button
        onClick={handleShareReview}
        disabled={isSharing}
        className={`bg-white/[0.08] hover:bg-white/[0.12] p-2 rounded-full transition-all duration-200 hover:shadow-lg flex items-center justify-center gap-1 ${
          isSharing ? 'opacity-50 cursor-not-allowed' : ''
        }`}
        title={isSharing ? t("Compartilhando...") : t("Compartilhar avaliação")}
      >
        {isSharing ? (
          <ToviSpinner className="h-4 w-4" />
        ) : (
          <Icon name="partilhar" className="h-4 w-4 text-gray-600" />
        )}
        <span className="text-xs font-medium hidden sm:inline text-gray-600">
          {isSharing ? t("Compartilhando") : t("Compartilhar")}
        </span>
      </button>
    </div>
  );
};

export default ReviewCardActions;
