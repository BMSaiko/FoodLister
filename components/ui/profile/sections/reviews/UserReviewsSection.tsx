import React from "react";

import { useProfilePages } from "@/hooks/users/useProfilePages";

import {  EmptyState, TouchButton } from "../shared";
import { toast } from "react-toastify";
import ReviewCard from "./ReviewCard";
import Icon from '@/components/ui/icons/Icon';
import useAppNavigation from '@/hooks/navigation/useAppNavigation';
import { useLanguage } from '@/contexts/LanguageContext';

interface UserReviewsSectionProps {
  userId: string;
  initialReviews: Array<{
    id: string;
    rating: number;
    comment?: string;
    amountSpent?: number;
    createdAt: string;
    restaurant: {
      id: string;
      name: string;
      imageUrl?: string;
      rating?: number;
      location?: string;
    };
  }>;
  initialTotal: number;
  isOwnProfile: boolean;
}

const UserReviewsSection: React.FC<UserReviewsSectionProps> = ({
  userId,
  initialReviews,
  initialTotal,
  isOwnProfile
}) => {
  const { navigate } = useAppNavigation();
  const { t } = useLanguage();
  const { items: reviews, total, hasMore, loadingMore: isLoadingMore, loadMore } = useProfilePages("reviews", userId, initialReviews, initialTotal);

  const handleShareReview = (review: any) => {
    const restaurant = review.restaurant || {};
    const reviewUrl = `${window.location.origin}/restaurants/${restaurant.id}?review=${review.id}`;
    
    if (navigator.share && !navigator.userAgent.includes("Firefox")) {
      navigator.share({
        title: t("Avaliação de {name} - FoodList", { name: restaurant.name || t("Restaurante") }),
        text: t("Confira minha avaliação deste restaurante no FoodList!"),
        url: reviewUrl,
      }).catch(() => {
        // Fallback to clipboard if share fails
        navigator.clipboard.writeText(reviewUrl).then(() => {
          toast.success(t("Link da avaliação copiado!"));
        });
      });
    } else {
      navigator.clipboard.writeText(reviewUrl).then(() => {
        toast.success(t("Link da avaliação copiado!"));
      });
    }
  };

  if (reviews.length === 0) {
    return (
      <EmptyState
        icon={<Icon name="estrela" className="h-8 w-8 text-gray-400" />}
        title={t("Nenhuma avaliação encontrada")}
        description={isOwnProfile
          ? t("Você ainda não avaliou nenhum restaurante. Comece a explorar e compartilhar suas experiências!")
          : t("Este usuário ainda não avaliou nenhum restaurante.")
        }
        action={isOwnProfile ? {
          label: t("Explorar restaurantes"),
          onClick: () => navigate("/restaurants"),
          icon: <Icon name="restaurantes" className="h-4 w-4" />
        } : undefined}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {reviews.map((review, index) => (
          <ReviewCard
            key={`${review.id}-${index}`}
            review={review}
            isOwnReview={isOwnProfile}
            onShare={() => handleShareReview(review)}
          />
        ))}
      </div>

      {/* Load More Button */}
      {hasMore && (
        <div className="flex justify-center pt-6">
          <TouchButton
            onClick={loadMore}
            loading={isLoadingMore}
            variant="primary"
            size="md"
            disabled={isLoadingMore}
            icon={isLoadingMore ? undefined : <Icon name="estrela" className="h-4 w-4" />}
            fullWidth={false}
          >
            {isLoadingMore ? t("Carregando...") : t("Carregar mais avaliações")}
          </TouchButton>
        </div>
      )}

      {/* Total Count */}
      {total > reviews.length && (
        <div className="text-center text-gray-500 text-sm ios-safe-padding-top">
          {t("Mostrando {count} de {total} avaliações", { count: reviews.length, total })}
        </div>
      )}
    </div>
  );
};

export default UserReviewsSection;
