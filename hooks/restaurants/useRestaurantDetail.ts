import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usePublicApiClient } from '@/hooks/auth/usePublicApiClient';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { fetchJson, HttpError } from '@/libs/query/fetcher';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';
import { Review } from '@/libs/types';
import { logError } from '@/utils/logger';
import { markRestaurantsChanged } from '@/utils/restaurantsVersion';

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
    try {
      const restaurant = await fetchRestaurant(id);
      await update(current => ({ ...current, restaurant }));
    } catch (failure) {
      logError('Error fetching updated restaurant data', failure);
    }
  }, [id, post, update]);

  const onReviewSubmitted = useCallback(async (review: Review) => {
    await update(current => ({ ...current, reviews: withReview(current.reviews, review) }));
    await refreshRating();
  }, [update, refreshRating]);

  const deleteReview = useCallback(async (reviewId: string) => {
    try {
      const response = await del(`/api/reviews/${reviewId}`);
      if (!response.ok) return false;
      await update(current => ({ ...current, reviews: current.reviews.filter(review => review.id !== reviewId) }));
      await refreshRating();
      return true;
    } catch (failure) {
      logError('Error deleting review', failure);
      return false;
    }
  }, [del, update, refreshRating]);

  const deleteRestaurant = useCallback(async () => {
    try {
      const response = await del(`/api/restaurants/${id}`);
      if (response.ok) markRestaurantsChanged();
      return response.ok;
    } catch (failure) {
      logError('Error deleting restaurant', failure);
      return false;
    }
  }, [id, del]);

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
