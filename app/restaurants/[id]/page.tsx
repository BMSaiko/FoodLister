'use client';

// app/restaurants/[id]/page.tsx
"use client";

import "leaflet/dist/leaflet.css";

import React, { useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import Link from "next/link";
import { toast } from "react-toastify";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useAuthUser } from '@/hooks/auth/useAuthUser';
import { useRestaurantDetail } from "@/hooks/restaurants/useRestaurantDetail";
import { useDeleteRestaurant } from "@/hooks/restaurants/useDeleteRestaurant";
import { shareRestaurant } from "@/utils/shareRestaurant";
import HeroSection from "@/components/ui/RestaurantDetails/HeroSection";
import AddToList from "@/components/ui/RestaurantDetails/AddToList";
import InfoBento from "@/components/ui/RestaurantDetails/InfoBento";
import RestaurantInfoPanel from "@/components/ui/RestaurantDetails/RestaurantInfoPanel";
import RestaurantLocation from "@/components/ui/RestaurantDetails/RestaurantLocation";
import ReportButton from "@/components/ui/common/ReportButton";
import ScrollToTopButton from "@/components/ui/common/ScrollToTopButton";
import useAppNavigation from '@/hooks/navigation/useAppNavigation';
import { useMyProfile } from "@/hooks/auth/useMyProfile";
import { useLanguage } from "@/contexts/LanguageContext";
import RestaurantDetailSkeleton from "@/components/skeletons/RestaurantDetailSkeleton";
import ErrorState from "@/components/ui/ErrorState";
import EmptyState from "@/components/ui/EmptyState";

const CategoryChips = dynamic(() => import("@/components/ui/RestaurantDetails/CategoryChips"));
const ReviewsSkeleton = () => (
  <div className="space-y-3">
    {[1, 2, 3].map(i => (
      <div key={i} className="h-24 rounded-xl bg-white/[0.03] border border-white/[0.06] animate-pulse" />
    ))}
  </div>
);
const ReviewsFeed = dynamic(() => import("@/components/ui/RestaurantDetails/ReviewsFeed"), {
  loading: () => <ReviewsSkeleton />,
});
const ListsSection = dynamic(() => import("@/components/ui/RestaurantDetails/ListsSection"));
const ScheduleMealModal = dynamic(() => import("@/components/ui/RestaurantDetails/ScheduleMealModal"), { ssr: false });

export default function RestaurantDetails() {
  const params = useParams();
  const searchParams = useSearchParams();
  const id = Array.isArray(params.id) ? params.id[0] : params.id || '';
  const reviewId = searchParams?.get('review');
  const { user } = useAuthUser();
  const { t } = useLanguage();
  const { navigate } = useAppNavigation();
  const {
    status, restaurant, lists, cuisineTypes, reviews, reviewCount,
    onReviewSubmitted, deleteReview, reload,
  } = useRestaurantDetail(id);
  const { deleteRestaurant } = useDeleteRestaurant();

  usePageTitle(restaurant?.name ? `${restaurant.name} - FoodLister` : "FoodLister - Restaurante");

  const userProfile = useMyProfile();
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [openReviewForm, setOpenReviewForm] = useState(0);
  const reviewsSectionRef = useRef<HTMLDivElement>(null);

  const handleShare = async () => {
    const result = await shareRestaurant(restaurant?.name || 'Restaurante', window.location.href);
    if (result.status === 'copied') toast.success(t('Link copiado para a área de transferência!'));
    else if (result.status === 'error') toast.error(result.message);
  };

  if (status === 'loading') {
    return <RestaurantDetailSkeleton />;
  }

  if (status === 'error') {
    return (
      <div className="min-h-page" style={{ backgroundColor: 'var(--background)' }}>
        <ErrorState
          title={t('Não conseguimos carregar o restaurante')}
          description="Verifica a tua ligação e tenta de novo."
          onRetry={reload}
          backHref="/restaurants"
          backLabel="Ver restaurantes"
        />
      </div>
    );
  }

  if (status !== 'ready' || !restaurant) {
    return (
      <div className="min-h-page" style={{ backgroundColor: 'var(--background)' }}>
        <EmptyState
          mascot="triste"
          title={t('Restaurante não encontrado')}
          description="Este restaurante não existe ou foi removido."
          action={
            <Link
              href="/restaurants"
              className="inline-flex items-center justify-center gap-2 rounded-xl px-5 min-h-[44px] text-sm font-medium bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition-colors"
            >
              {t('Ver restaurantes')}
            </Link>
          }
        />
      </div>
    );
  }

  const handleDeleteRestaurant = () => {
    deleteRestaurant(restaurant.id);
    navigate('/restaurants', { replace: true });
  };

  const canManage = !!(user && (restaurant.creator_id === user.id || userProfile?.isAdmin));
  const addToListEl = (
    <AddToList
      restaurantId={restaurant.id}
      isAdmin={!!userProfile?.isAdmin}
      existingListIds={lists.map((l: any) => l.id)}
    />
  );

  return (
    <div className="min-h-page" style={{ backgroundColor: 'var(--background)' }}>

      <HeroSection
        restaurant={restaurant}
        reviewImages={reviews.flatMap(r => (r as any).images || []).filter(Boolean)}
        reviewCount={reviewCount}
        onShare={handleShare}
        onSchedule={() => setIsScheduleModalOpen(true)}
        onReview={user ? () => setOpenReviewForm(n => n + 1) : undefined}
        onEdit={canManage ? () => navigate(`/restaurants/${restaurant.id}/edit`) : undefined}
        isOwner={canManage}
        onDelete={userProfile?.isAdmin ? handleDeleteRestaurant : undefined}
        canDelete={!!userProfile?.isAdmin}
        listAction={user ? addToListEl : undefined}
        actionExtra={user ? (
          <>
            <div className="lg:hidden">{addToListEl}</div>
            <ReportButton targetType="restaurant" targetId={restaurant.id} />
          </>
        ) : undefined}
      >
        <RestaurantInfoPanel restaurant={restaurant} />
        <RestaurantLocation restaurant={restaurant} />

        <InfoBento menuImages={restaurant.menu_images} />

        <CategoryChips
          cuisineTypes={cuisineTypes}
          dietaryOptions={restaurant.dietary_options || []}
          features={restaurant.features || []}
        />

        <ReviewsFeed
          userProfile={userProfile}
          ref={reviewsSectionRef}
          restaurantId={id}
          reviews={reviews}
          reviewCount={reviewCount}
          user={user}
          loading={false}
          onReviewSubmitted={onReviewSubmitted}
          onEditReview={() => {}}
          onDeleteReview={deleteReview}
          restaurantRating={restaurant.rating}
          highlightReviewId={reviewId || undefined}
          openFormSignal={openReviewForm}
        />

        <ListsSection lists={lists} />
      </HeroSection>

      <ScheduleMealModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        restaurantName={restaurant.name}
        restaurantId={restaurant.id}
      />

      <ScrollToTopButton />
    </div>
  );
}
