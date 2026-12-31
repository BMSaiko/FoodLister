"use client";

import React, { useState, useMemo } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useViewerId } from "@/hooks/auth/useViewerId";
import { ANONYMOUS_VIEWER, queryKeys } from "@/libs/query/keys";
import { useOptimisticAction } from "@/libs/query/optimistic";
import { HttpError } from "@/libs/query/fetcher";
import { usePageTitle } from "@/hooks/usePageTitle";
import RestaurantRoulette from "@/components/ui/RestaurantRoulette";
import Link from "next/link";
import { toast } from "react-toastify";
import { useShare } from "@/hooks/utilities/useShare";
import ErrorBoundary from "@/components/ui/ErrorBoundary";
import ErrorState from "@/components/ui/ErrorState";
import EmptyState from "@/components/ui/EmptyState";
import ListDetailSkeleton from "@/components/skeletons/ListDetailSkeleton";
import ListSidePanel from "@/components/ui/lists/ListSidePanel";
import dynamic from "next/dynamic";

const ListStatistics = dynamic(() => import("@/components/ui/lists/ListStatistics"), { ssr: false });
import ListRestaurantView from "@/components/ui/lists/ListRestaurantView";
import ListComments from "@/components/ui/lists/ListComments";
import ReportButton from "@/components/ui/common/ReportButton";
import ListCollaborators from "@/components/ui/lists/ListCollaborators";
import ListActivityFeed from "@/components/ui/lists/ListActivityFeed";
import RestaurantFilters from "@/components/ui/Filters/RestaurantFilters";
import NearbyBar from "@/components/ui/Nearby/NearbyBar";
import LikeButton from "@/components/ui/lists/LikeButton";
import { useUrlState } from "@/hooks/navigation/useUrlState";
import { filterRestaurants, restaurantFilterFields } from "@/hooks/restaurants/restaurantFilterState";
import { toListRestaurant, useListDetail, type ListRestaurant } from "@/hooks/lists/useListDetail";
import { useAfterWrite } from '@/hooks/data/useAfterWrite';
import { useNearbyWithin } from "@/hooks/restaurants/useNearbyView";
import Icon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts';

interface ListSummary {
  id: string;
  [field: string]: unknown;
}

interface SavedListsEntry {
  key: readonly unknown[];
  list: ListSummary;
  index: number;
}

export default function ListDetails() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const highlightCommentId = searchParams?.get('comment') || undefined;
  const router = useRouter();
  const { t } = useLanguage();
  const { list, restaurants: listed, userRole, status, dropRestaurant, reload } = useListDetail(id);
usePageTitle(list?.name ? `${list.name} - FoodLister` : "FoodLister - Lista");
  const [applied, setApplied] = useState<{ listId: string; restaurants: ListRestaurant[] } | null>(null);
  const restaurants = applied?.listId === id ? applied.restaurants : listed;
  const [showRoulette, setShowRoulette] = useState(false);
  const [filters, setFilters] = useUrlState(restaurantFilterFields);
  const filteredRestaurants = useMemo(() => filterRestaurants(restaurants, filters), [restaurants, filters]);
  const nearby = useNearbyWithin(restaurants);
  const [applyingFilters, setApplyingFilters] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const { share } = useShare();
  const afterWrite = useAfterWrite();
  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;
  const listsKey = useMemo(() => queryKeys.viewer(viewer, 'lists'), [viewer]);

  const handleShareList = async () => {
    if (!list) return;
    await share({ title: list.name, text: list.description || t('Vê a lista "{name}" no FoodLister!', { name: list.name }), url: `/lists/${id}` });
  };

  const { mutate: deleteListMutate } = useOptimisticAction<{ listId: string }, SavedListsEntry[] | undefined>({
    mutationFn: async ({ listId }, signal) => {
      const res = await fetch(`/api/lists/${listId}`, { method: 'DELETE', credentials: 'include', signal });
      if (res.ok || res.status === 404) return;
      const body = await res.json().catch(() => null);
      throw new HttpError(res.status, typeof body?.error === 'string' ? body.error : undefined);
    },
    apply: (cacheClient, { listId }) => {
      const saved: SavedListsEntry[] = [];
      for (const [key, data] of cacheClient.getQueriesData<ListSummary[]>({ queryKey: listsKey })) {
        const index = data?.findIndex(entry => entry.id === listId) ?? -1;
        if (data && index !== -1) saved.push({ key, list: data[index], index });
      }
      if (saved.length === 0) return undefined;
      cacheClient.setQueriesData<ListSummary[]>({ queryKey: listsKey }, lists => lists?.filter(entry => entry.id !== listId));
      return saved;
    },
    revert: (cacheClient, _vars, saved) => {
      if (!saved) return;
      for (const { key, list: removed, index } of saved) {
        cacheClient.setQueryData<ListSummary[]>(key, cur => {
          if (!cur || cur.some(entry => entry.id === removed.id)) return cur;
          const lists = [...cur];
          lists.splice(Math.min(index, lists.length), 0, removed);
          return lists;
        });
      }
    },
    event: 'list',
    scope: [listsKey],
    action: 'delete-list',
    resourceKey: ({ listId }) => `list:${listId}`,
  });

  const handleRemoveRestaurant = (restaurantId: string) => {
    if (!confirm(t('Remover este restaurante da lista?'))) return;
    setApplied(null);
    dropRestaurant(restaurantId);
  };

  const handleDuplicateList = async () => {
    if (!list) return;
    setDuplicating(true);
    try {
      const res = await fetch(`/api/lists/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: `${list.name} (Copia)` }), credentials: "include" });
      const data = await res.json();
      if (res.ok) { void afterWrite("list", { leavingPage: true }); toast.success(t("Lista duplicada!")); router.push(`/lists/${data.list.id}`); }
      else toast.error(data.error || t("Erro ao duplicar"));
    } catch { toast.error(t("Erro ao duplicar")); }
    finally { setDuplicating(false); }
  };

  const handleDeleteList = () => {
    if (!list) return;
    if (!confirm(t('Tens a certeza que desejas eliminar a lista "{name}"?', { name: list.name }))) return;
    setDeleting(true);
    deleteListMutate({ listId: id });
    router.push('/lists');
  };

  const applyFilters = async () => {
    if (!list?.filters) return;
    setApplyingFilters(true);
    try {
      const supabase = (await import("@/libs/supabase/client")).getClient();
      const filters = list.filters;

      // Fetch junction table IDs in parallel (independent queries)
      const [cuisinesRes, featuresRes, dietaryRes] = await Promise.all([
        filters.cuisineTypes?.length
          ? supabase.from("restaurant_cuisine_types").select("restaurant_id").in("cuisine_type_id", filters.cuisineTypes)
          : Promise.resolve({ data: [] }),
        filters.features?.length
          ? supabase.from("restaurant_restaurant_features").select("restaurant_id").in("feature_id", filters.features)
          : Promise.resolve({ data: [] }),
        filters.dietaryOptions?.length
          ? supabase.from("restaurant_dietary_options_junction").select("restaurant_id").in("dietary_option_id", filters.dietaryOptions)
          : Promise.resolve({ data: [] }),
      ]);

      if ((filters.cuisineTypes?.length > 0 && (cuisinesRes.data?.length ?? 0) === 0) ||
          (filters.features?.length > 0 && (featuresRes.data?.length ?? 0) === 0) ||
          (filters.dietaryOptions?.length > 0 && (dietaryRes.data?.length ?? 0) === 0)) {
        setApplied({ listId: id, restaurants: [] }); return;
      }

      let query = supabase.from("restaurants").select("*");
      if (cuisinesRes.data?.length) query = query.in("id", [...new Set(cuisinesRes.data.map((x: any) => x.restaurant_id))]);
      if (featuresRes.data?.length) query = query.in("id", [...new Set(featuresRes.data.map((x: any) => x.restaurant_id))]);
      if (dietaryRes.data?.length) query = query.in("id", [...new Set(dietaryRes.data.map((x: any) => x.restaurant_id))]);
      query = query.gte("price_per_person", filters.priceRange?.[0] ?? 0).lte("price_per_person", filters.priceRange?.[1] ?? 100).gte("rating", filters.minRating ?? 0);
      const { data, error } = await query;
      if (!error && data) {
        setApplied({ listId: id, restaurants: data.map(toListRestaurant) });
      }
    } catch (err) { console.error("Filter error:", err); }
    finally { setApplyingFilters(false); }
  };

  // Compute stats for meta bar
  const metaStats = useMemo(() => {
    if (!restaurants.length) return { avgRating: undefined as number | undefined, avgPrice: undefined as number | undefined, uniqueLocations: 0 };
    const ratings: number[] = restaurants.filter((r): r is typeof r & { rating: number } => r.rating != null && (r.review_count ?? 0) > 0).map(r => r.rating);
    const prices: number[] = restaurants.filter((r): r is typeof r & { price_per_person: number } => r.price_per_person != null).map(r => r.price_per_person);
    const locations = [...new Set(restaurants.filter(r => r.location).map(r => r.location))];
    return {
      avgRating: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : undefined,
      avgPrice: prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : undefined,
      uniqueLocations: locations.length,
    };
  }, [restaurants]);

  if (status === 'loading') {
    return (
      <ErrorBoundary pageName="ListDetails">
        <ListDetailSkeleton />
      </ErrorBoundary>
    );
  }

  if (status === 'error') {
    return (
      <ErrorBoundary pageName="ListDetails">
        <div className="min-h-page" style={{ backgroundColor: "var(--background)" }}>
          <ErrorState
            title={t('Não conseguimos carregar a lista')}
            description="Verifica a tua ligação e tenta de novo."
            onRetry={reload}
            backHref="/lists"
            backLabel="Voltar às listas"
          />
        </div>
      </ErrorBoundary>
    );
  }

  if (status === 'notFound' || !list) {
    return (
      <ErrorBoundary pageName="ListDetails">
        <div className="min-h-page" style={{ backgroundColor: "var(--background)" }}>
          <EmptyState
            mascot="triste"
            title={t('Lista não encontrada')}
            description="Esta lista não existe ou foi removida."
            action={
              <Link
                href="/lists"
                className="inline-flex items-center justify-center gap-2 rounded-xl px-5 min-h-[44px] text-sm font-medium border border-[var(--gray-200)] text-[var(--foreground)] hover:bg-[var(--background-secondary)] transition-colors"
              >
                <Icon name="seta-esq" className="h-4 w-4" />
                {t('Voltar às listas')}
              </Link>
            }
          />
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary pageName="ListDetails">
      <div className="min-h-page" style={{ backgroundColor: "var(--background)" }}>

        <div className="max-w-[1240px] mx-auto px-4 md:px-8 py-5 md:py-6">
          <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-7 items-start">
            <div className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-1">
              <Link href="/lists" className="inline-flex items-center text-white/50 hover:text-white transition-colors mb-2 text-sm min-h-[44px]">
                <Icon name="seta-esq" className="h-4 w-4 mr-2" />
                <span>{t("Listas")}</span>
              </Link>
              <ListSidePanel
                list={list}
                restaurants={restaurants}
                tags={list.tags}
                isPublic={list.is_public}
                creator={list.creator_display_name || list.creator_name || list.creator}
                creatorId={list.creator_user_code || list.creator_id}
                createdAt={list.created_at}
                isOwner={userRole === 'owner'}
                canEdit={userRole === 'owner' || userRole === 'editor'}
                duplicating={duplicating}
                deleting={deleting}
                avgRating={metaStats.avgRating}
                avgPrice={metaStats.avgPrice}
                uniqueLocations={metaStats.uniqueLocations}
                showComments={!!list.is_public}
                hasFilters={!!list.filters}
                applyingFilters={applyingFilters}
                onShare={handleShareList}
                onRoulette={() => setShowRoulette(true)}
                onDuplicate={handleDuplicateList}
                onDelete={handleDeleteList}
                onApplyFilters={applyFilters}
                likeSlot={
                  <>
                    <LikeButton listId={id} />
                    <ReportButton targetType="list" targetId={list.id} label="" />
                  </>
                }
              />
            </div>

            <main className="min-w-0 font-sans">
              <RestaurantFilters
                variant="mock"
                restaurants={restaurants}
                filters={filters}
                onFiltersChange={setFilters}
                rightSlot={
                  <>
                    <NearbyBar
                      active={nearby.active}
                      onToggle={nearby.toggle}
                      radius={nearby.radius}
                      onRadius={nearby.changeRadius}
                      loading={nearby.loading}
                      error={nearby.error}
                      locationError={nearby.locationError}
                    />
                    {nearby.matches && nearby.matches.length > 0 && (
                      <span className="text-xs text-white/40">{t("{count} a {radius_km} km", { count: nearby.matches.length, radius_km: nearby.radius })}</span>
                    )}
                  </>
                }
              />

              <div className="mb-8">
                <ListRestaurantView
                  restaurants={nearby.matches ?? filteredRestaurants}
                  totalCount={restaurants.length}
                  canRemove={userRole === 'owner' || userRole === 'editor'}
                  onRemove={handleRemoveRestaurant}
                />
              </div>

              {restaurants.length > 0 && (
                <details className="mb-4 rounded-[14px] border border-white/[0.08] bg-[#0c0c0c] p-4">
                  <summary className="min-h-[44px] cursor-pointer text-[13px] font-medium uppercase tracking-[0.08em] text-white/50">{t("Mais estatísticas (cozinhas, preços)")}</summary>
                  <div className="mt-4"><ListStatistics restaurants={restaurants} /></div>
                </details>
              )}

              {userRole === 'owner' && (
                <div className="mb-4">
                  <ListCollaborators listId={id} isOwner={true} />
                  </div>
              )}

              {list.is_public && (
                <div id="comentarios" className="mb-4 scroll-mt-20">
                  <ListComments listId={id} isOwner={userRole === 'owner'} highlightCommentId={highlightCommentId} />
                </div>
              )}

              <div id="atividade" className="mb-8 scroll-mt-20">
                <ListActivityFeed listId={id} />
              </div>
            </main>
          </div>
        </div>

        {/* Roulette Modal */}
        {showRoulette && (
          <RestaurantRoulette restaurants={restaurants} onClose={() => setShowRoulette(false)} />
        )}
      </div>
    </ErrorBoundary>
  );
}