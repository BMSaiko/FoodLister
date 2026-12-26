import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usePublicApiClient } from '@/hooks/auth/usePublicApiClient';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { fetchJson, HttpError } from '@/libs/query/fetcher';
import { invalidateAfter } from '@/libs/query/invalidate';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';
import { useOptimisticAction } from '@/libs/query/optimistic';
import { Review } from '@/libs/types';
import { logError } from '@/utils/logger';

export interface RestaurantDetail {
  id: string;
  name: string;
  description?: string;
  price_per_person?: number;
  rating?: number;
  location?: string;
  source_url?: string;
  creator?: string;
  menu_url?: string;
  menu_links?: string[];
  menu_images?: string[];
  phone_numbers?: string[];
  visited: boolean;
  created_at: string;
  updated_at: string;
  creator_id?: string;
  creator_name?: string;
  cuisine_types?: any[];
  review_count?: number;
  display_image_index?: number;
  latitude?: number;
  longitude?: number;
  images?: string[];
  dietary_options?: any[];
  features?: any[];
  lists?: any[];
}

export type RestaurantDetailStatus = 'loading' | 'ready' | 'notFound' | 'error';

interface RestaurantDetailData {
  restaurant: RestaurantDetail;
  reviews: Review[];
}

const NO_ITEMS: any[] = [];

async function fetchRestaurant(id: string, signal?: AbortSignal): Promise<RestaurantDetail> {
  const { restaurant } = await fetchJson<{ restaurant?: RestaurantDetail }>(`/api/restaurants/${id}`, { signal });
  if (!restaurant) throw new HttpError(404);
  return restaurant;
}

async function fetchReviews(id: string, signal?: AbortSignal): Promise<Review[] | null> {
  try {
    const { reviews } = await fetchJson<{ reviews?: Review[] }>(`/api/reviews?restaurant_id=${id}`, { signal });
    return reviews ?? null;
  } catch {
    return null;
  }
}

function withReview(reviews: Review[], review: Review): Review[] {
  return reviews.some(({ id }) => id === review.id)
    ? reviews.map(current => (current.id === review.id ? review : current))
    : [review, ...reviews];
}

function statusOf(data: RestaurantDetailData | undefined, error: unknown): RestaurantDetailStatus {
  if (data) return 'ready';
  if (!error) return 'loading';
  return error instanceof HttpError && error.status === 404 ? 'notFound' : 'error';
}

export function useRestaurantDetail(id: string) {
  const { post, del } = usePublicApiClient();
  const client = useQueryClient();
  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;

  const { data, error, refetch } = useQuery<RestaurantDetailData>({
    queryKey: queryKeys.viewer(viewer, 'restaurant', id),
    enabled: Boolean(id) && viewerId !== undefined,
    queryFn: async ({ signal, queryKey }) => {
      const [restaurant, reviews] = await Promise.all([fetchRestaurant(id, signal), fetchReviews(id, signal)]);
      const known = client.getQueryData<RestaurantDetailData>(queryKey)?.reviews;
      return { restaurant, reviews: reviews ?? known ?? [] };
    },
  });

  const update = useCallback(async (change: (current: RestaurantDetailData) => RestaurantDetailData) => {
    const queryKey = queryKeys.viewer(viewer, 'restaurant', id);
    await client.cancelQueries({ queryKey });
    client.setQueryData<RestaurantDetailData>(queryKey, current => current && change(current));
  }, [client, viewer, id]);

  const refreshRating = useCallback(async () => {
    try {
      const response = await post(`/api/restaurants/${id}/rating`, {});
      const { restaurant } = await response.json();
      if (response.ok && restaurant) {
        await update(current => ({ ...current, restaurant: { ...current.restaurant, rating: restaurant.rating } }));
      }
    } catch (failure) {
      logError('Error updating restaurant rating', failure);
    }
    await invalidateAfter(client, 'review');
  }, [client, id, post, update]);

  const onReviewSubmitted = useCallback(async (review: Review) => {
    await update(current => ({ ...current, reviews: withReview(current.reviews, review) }));
    await refreshRating();
  }, [update, refreshRating]);

  const detailKey = queryKeys.viewer(viewer, 'restaurant', id);

  const { mutate: deleteReviewMutate } = useOptimisticAction<{ reviewId: string }, { review: Review; index: number } | undefined>({
    mutationFn: async ({ reviewId }, signal) => {
      const response = await fetch(`/api/reviews/${reviewId}`, { method: 'DELETE', signal });
      if (response.status === 404) return;
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new HttpError(response.status, typeof body?.error === 'string' ? body.error : undefined);
      }
      try {
        const ratingResponse = await post(`/api/restaurants/${id}/rating`, {});
        const { restaurant } = await ratingResponse.json();
        if (restaurant) {
          await update(current => ({ ...current, restaurant: { ...current.restaurant, rating: restaurant.rating } }));
        }
      } catch (failure) {
        logError('Error updating restaurant rating', failure);
      }
    },
    apply: (cacheClient, { reviewId }) => {
      const current = cacheClient.getQueryData<RestaurantDetailData>(detailKey);
      const index = current?.reviews.findIndex(review => review.id === reviewId) ?? -1;
      if (!current || index === -1) return undefined;
      cacheClient.setQueryData<RestaurantDetailData>(detailKey, data => data && {
        ...data,
        reviews: data.reviews.filter(review => review.id !== reviewId),
      });
      return { review: current.reviews[index], index };
    },
    revert: (cacheClient, { reviewId }, context) => {
      if (!context) return;
      cacheClient.setQueryData<RestaurantDetailData>(detailKey, current => {
        if (!current || current.reviews.some(review => review.id === reviewId)) return current;
        const reviews = [...current.reviews];
        reviews.splice(Math.min(context.index, reviews.length), 0, context.review);
        return { ...current, reviews };
      });
    },
    event: 'review',
    scope: [detailKey],
    action: 'delete-review',
    resourceKey: ({ reviewId }) => `review:${reviewId}`,
  });

  const deleteReview = useCallback((reviewId: string) => {
    deleteReviewMutate({ reviewId });
  }, [deleteReviewMutate]);

  const deleteRestaurant = useCallback(async () => {
    try {
      const response = await del(`/api/restaurants/${id}`);
      if (response.ok) void invalidateAfter(client, 'restaurant', { leavingPage: true });
      return response.ok;
    } catch (failure) {
      logError('Error deleting restaurant', failure);
      return false;
    }
  }, [client, id, del]);

  const restaurant = data?.restaurant ?? null;
  const reviews = data?.reviews ?? (NO_ITEMS as Review[]);

  return {
    status: statusOf(data, error),
    restaurant,
    lists: restaurant?.lists ?? NO_ITEMS,
    cuisineTypes: restaurant?.cuisine_types ?? NO_ITEMS,
    reviews,
    reviewCount: reviews.length,
    onReviewSubmitted,
    deleteReview,
    deleteRestaurant,
    reload: refetch,
  };
}
