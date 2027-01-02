"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAuthUser } from '@/hooks/auth/useAuthUser';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { useParams } from "next/navigation";
import { usePageTitle } from "@/hooks/usePageTitle";
import { choiceField, useUrlState } from "@/hooks/navigation/useUrlState";
import { useFollow } from "@/hooks/users/useFollow";
import { useMealsCount } from "@/hooks/users/useMealsCount";
import { useProfileRestaurants } from "@/hooks/users/useProfileRestaurants";
import { useUserProfile, type UserProfile } from "@/hooks/users/useUserProfile";
import { useOptimisticAction } from "@/libs/query/optimistic";
import { HttpError } from "@/libs/query/fetcher";
import { ANONYMOUS_VIEWER, queryKeys } from "@/libs/query/keys";
import { toast } from "react-toastify";
import { useLanguage } from "@/contexts";
import { localeForLang } from "@/libs/languages";
import ScrollToTopButton from "@/components/ui/common/ScrollToTopButton";
import UserProfileHeader from "@/components/ui/profile/UserProfileHeader";
import ReportButton from "@/components/ui/common/ReportButton";
import ProfileStats from "@/components/ui/profile/ProfileStats";
import ProfileTabs from "@/components/ui/profile/ProfileTabs";
import UserReviewsSection from "@/components/ui/profile/sections/reviews/UserReviewsSection";
import UserListsSection from "@/components/ui/profile/sections/lists/UserListsSection";
import UserRestaurantsSection from "@/components/ui/profile/sections/restaurants/UserRestaurantsSection";
import ScheduledMealsSection from "@/components/ui/profile/sections/meals/ScheduledMealsSection";
import ProfileSkeleton from "@/components/skeletons/ProfileSkeleton";
import ErrorState from "@/components/ui/ErrorState";
import EmptyState from "@/components/ui/EmptyState";
import Icon from '@/components/ui/icons/Icon';
import { logError } from '@/utils/logger';
import PendingMark from '@/components/pwa/PendingMark';

const TABS = ["reviews", "lists", "restaurants", "meals", "activity"] as const;
const viewSchema = { tab: choiceField("tab", TABS, "reviews") };

const UserProfilePage = () => {
  const { t, lang } = useLanguage();
  const { user, loading: authLoading } = useAuthUser();
  const params = useParams();
  const userId = params.id as string;

  const [{ tab: activeTab }, setView] = useUrlState(viewSchema);
  const [copySuccess, setCopySuccess] = useState(false);
  const totalMeals = useMealsCount();

  const { profile, loading, error, notFound, refetch } = useUserProfile(userId);
  useProfileRestaurants(userId);

  useEffect(() => {
    if (error) logError('Profile load failed', error);
  }, [error]);

  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;
  const profileKey = queryKeys.viewer(viewer, 'profile', userId);

  const { mutate: togglePrivacy, isPending: isUpdatingPrivacy } = useOptimisticAction<
    { publicProfile: boolean },
    boolean | undefined
  >({
    mutationFn: async ({ publicProfile }, signal) => {
      const response = await fetch("/api/users/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ public_profile: publicProfile }),
        signal,
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new HttpError(response.status, typeof body?.error === 'string' ? body.error : undefined);
      }
    },
    apply: (cacheClient) => {
      const current = cacheClient.getQueryData<UserProfile>(profileKey);
      if (!current) return undefined;
      cacheClient.setQueryData<UserProfile>(profileKey, cur => cur && { ...cur, publicProfile: !cur.publicProfile });
      return current.publicProfile;
    },
    revert: (cacheClient, _vars, previous) => {
      if (previous === undefined) return;
      cacheClient.setQueryData<UserProfile>(profileKey, cur => cur && { ...cur, publicProfile: previous });
    },
    event: 'profile',
    scope: [profileKey],
    action: 'privacy-toggle',
    resourceKey: () => 'profile',
  });

  usePageTitle(profile?.name ? `${profile.name} - FoodLister` : t("FoodLister - Perfil"));

  const handleTabChange = (tab: string) => setView({ tab: tab as (typeof TABS)[number] });

  const handleCopyProfileLink = () => {
    const url = `${window.location.origin}/users/${profile?.userIdCode || userId}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopySuccess(true);
      toast.success(t("Link copiado!"));
      setTimeout(() => setCopySuccess(false), 2000);
    });
  };

  const handleShareProfile = async () => {
    const url = `${window.location.origin}/users/${profile?.userIdCode || userId}`;
    if (navigator.share) {
      try { await navigator.share({ title: t('{name} - FoodLister', { name: profile?.name || '' }), text: t("Ve o perfil de {name}", { name: profile?.name || "" }), url }); } catch { /* cancelled */ }
    } else {
      handleCopyProfileLink();
    }
  };

  const handlePrivacyToggle = () => {
    if (!profile) return;
    togglePrivacy({ publicProfile: !profile.publicProfile });
  };

  const isOwnProfile = !!(user && (userId === user.id || (profile && profile.id === user.id)));

  const canFollow = !!user && !isOwnProfile && !!profile?.id;

  const { following: isFollowing, followers: followCount, toggle } = useFollow(profile?.id, canFollow);

  const handleToggleFollow = () => {
    if (!profile?.id) return;
    toggle(!isFollowing);
  };

  // Loading
  if (authLoading || (loading && !profile)) return <ProfileSkeleton />;

  // Error
  if (error && !notFound) {
    return (
      <div className="min-h-page bg-[var(--background)] flex items-center justify-center p-4">
        <ErrorState
          title={t("Não conseguimos carregar o perfil")}
          description={t("Verifica a ligação e tenta de novo.")}
          onRetry={refetch}
          backHref="/restaurants"
          backLabel={t("Explorar Restaurantes")}
        />
      </div>
    );
  }

  // Not found
  if (notFound || !profile) {
    return (
      <div className="min-h-page bg-[var(--background)] flex items-center justify-center p-4">
        <EmptyState
          mascot="triste"
          title={t("Perfil não encontrado")}
          description={t("Este perfil não existe ou está privado.")}
          action={
            <Link
              href="/restaurants"
              className="inline-flex items-center justify-center gap-2 rounded-xl px-5 min-h-[44px] text-sm font-medium bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] transition-colors"
            >
              {t("Explorar Restaurantes")}
            </Link>
          }
        />
      </div>
    );
  }

  const tabCounts = {
    reviews: profile.stats?.totalReviews ?? 0,
    lists: profile.stats?.totalLists ?? 0,
    restaurants: profile.stats?.totalRestaurantsAdded ?? 0,
    meals: totalMeals,
    activity: (profile.stats?.totalReviews ?? 0) + (profile.stats?.totalLists ?? 0),
  };

  return (
    <div className="min-h-page bg-[var(--background)]">

      <div className="max-w-5xl mx-auto px-4 py-6">
        {/* Header */}
        <UserProfileHeader
          name={profile.name}
          userIdCode={profile.userIdCode}
          profileImage={profile.profileImage}
          bio={profile.bio}
          location={profile.location}
          website={profile.website}
          joinedDate={profile.stats?.joinedDate}
          isPublic={profile.publicProfile}
          isOwnProfile={isOwnProfile}
          onCopyLink={handleCopyProfileLink}
          onShare={handleShareProfile}
          onPrivacyToggle={handlePrivacyToggle}
          copySuccess={copySuccess}
          isUpdatingPrivacy={isUpdatingPrivacy}
          canFollow={canFollow}
          isFollowing={isFollowing}
          followCount={followCount}
          onToggleFollow={handleToggleFollow}
        />
        {profile && (
          <div className="px-4 flex justify-end">
            <PendingMark type="follow" ids={[profile.id]} />
          </div>
        )}
        {user && !isOwnProfile && (
          <div className="px-4 pb-2 flex justify-end">
            <ReportButton targetType="profile" targetId={profile.id} label="Reportar perfil" />
          </div>
        )}

        {/* Stats */}
        <ProfileStats
          totalReviews={profile.stats?.totalReviews ?? 0}
          totalLists={profile.stats?.totalLists ?? 0}
          totalRestaurantsAdded={profile.stats?.totalRestaurantsAdded ?? 0}
          totalFollowers={profile.stats?.totalFollowers ?? 0}
        />

        {/* Content Card */}
        <div className="p-1.5 rounded-3xl bg-white/[0.02] border border-white/[0.06]">
          <div className="rounded-2xl bg-white/[0.03] overflow-hidden">
            {/* Tabs */}
            <ProfileTabs activeTab={activeTab} onTabChange={handleTabChange} counts={tabCounts} />

            {/* Tab Content */}
            <div className="p-4 md:p-6">
              {activeTab === "reviews" && (
                <UserReviewsSection userId={userId} initialReviews={profile.recentReviews || []} initialTotal={profile.stats?.totalReviews ?? 0} isOwnProfile={isOwnProfile} />
              )}
              {activeTab === "lists" && (
                <UserListsSection userId={userId} initialLists={profile.recentLists || []} initialTotal={profile.stats?.totalLists ?? 0} isOwnProfile={isOwnProfile} />
              )}
              {activeTab === "restaurants" && (
                <UserRestaurantsSection userId={userId} initialTotal={profile.stats?.totalRestaurantsAdded ?? 0} isOwnProfile={isOwnProfile} />
              )}
              {activeTab === "meals" && (
                <ScheduledMealsSection userId={profile.id} type={isOwnProfile ? "all" : "organized"} />
              )}
              {activeTab === "activity" && (
                <div className="space-y-6">
                  {/* Recent Reviews */}
                  <div>
                    <h3 className="text-lg font-semibold text-white/80 mb-4 flex items-center gap-2">
                      <Icon name="estrela" className="h-5 w-5 text-amber-400" />{t("Últimas Reviews")}
                    </h3>
                    {(profile.recentReviews || []).length > 0 ? (
                      <div className="space-y-3">
                        {(profile.recentReviews || []).slice(0, 3).map((review: any) => (
                          <div key={review.id} className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                            <div className="flex items-start justify-between mb-2">
                              <div>
                                <p className="font-medium text-white/80 text-sm">{review.restaurant?.name || t("Restaurante")}</p>
                                <div className="flex items-center gap-2 mt-1">
                                  <span className="text-amber-400 text-sm font-semibold">{review.rating}/5</span>
                                  <span className="text-white/25 text-xs">{new Date(review.createdAt).toLocaleDateString(localeForLang(lang))}</span>
                                </div>
                              </div>
                              {review.restaurant?.imageUrl && (
                                <img src={review.restaurant?.imageUrl} alt="" className="w-12 h-12 rounded-lg object-cover" />
                              )}
                            </div>
                            {review.comment && <p className="text-white/40 text-sm line-clamp-2">{review.comment}</p>}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-white/30 text-sm py-4 text-center">{t("Nenhuma review encontrada.")}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <ScrollToTopButton />


    </div>
  );
};

export default UserProfilePage;
