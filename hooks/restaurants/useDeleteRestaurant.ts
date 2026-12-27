import type { InfiniteData } from '@tanstack/react-query';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { HttpError } from '@/libs/query/fetcher';
import { ANONYMOUS_VIEWER, queryKeys } from '@/libs/query/keys';
import { useOptimisticAction } from '@/libs/query/optimistic';

interface RestaurantRef {
  id: string;
  [field: string]: unknown;
}

type CacheShape = 'infinite' | 'nearby' | 'map' | 'profile';

interface SavedEntry {
  key: readonly unknown[];
  restaurant: RestaurantRef;
  index: number;
  page?: number;
  shape: CacheShape;
}

function viewOf(entry: SavedEntry, current: any): { list: RestaurantRef[] | undefined; replace: (list: RestaurantRef[]) => unknown } | null {
  if (!current) return null;
  if (entry.shape === 'infinite') {
    const page = current.pages?.[entry.page ?? -1];
    if (!page) return null;
    return {
      list: page.restaurants,
      replace: list => ({
        ...current,
        pages: current.pages.map((item: any, index: number) => (index === entry.page ? { ...item, restaurants: list } : item)),
      }),
    };
  }
  if (entry.shape === 'map') {
    return { list: Array.isArray(current) ? current : undefined, replace: list => list };
  }
  const field = entry.shape === 'nearby' ? 'restaurants' : 'items';
  return { list: current[field], replace: list => ({ ...current, [field]: list }) };
}

export function useDeleteRestaurant() {
  const viewerId = useViewerId();
  const viewer = viewerId ?? ANONYMOUS_VIEWER;

  const { mutate } = useOptimisticAction<{ restaurantId: string }, SavedEntry[] | undefined>({
    mutationFn: async ({ restaurantId }, signal) => {
      const response = await fetch(`/api/restaurants/${restaurantId}`, { method: 'DELETE', signal });
      if (response.ok || response.status === 404) return;
      const body = await response.json().catch(() => null);
      throw new HttpError(response.status, typeof body?.error === 'string' ? body.error : undefined);
    },
    apply: (cacheClient, { restaurantId }) => {
      const saved: SavedEntry[] = [];
      const collect = (shape: CacheShape, key: readonly unknown[], list: RestaurantRef[] | undefined, page?: number) => {
        const index = list?.findIndex(restaurant => restaurant.id === restaurantId) ?? -1;
        if (list && index !== -1) saved.push({ key, restaurant: list[index], index, page, shape });
      };
      for (const [key, data] of cacheClient.getQueriesData<InfiniteData<{ restaurants: RestaurantRef[] }>>({ queryKey: queryKeys.public('restaurants') })) {
        data?.pages?.forEach((page, pageIndex) => collect('infinite', key, page?.restaurants, pageIndex));
      }
      for (const [key, data] of cacheClient.getQueriesData<{ restaurants?: RestaurantRef[] }>({ queryKey: queryKeys.public('restaurants-nearby') })) {
        collect('nearby', key, data?.restaurants);
      }
      for (const [key, data] of cacheClient.getQueriesData<RestaurantRef[]>({ queryKey: queryKeys.public('restaurants-map') })) {
        collect('map', key, Array.isArray(data) ? data : undefined);
      }
      for (const [key, data] of cacheClient.getQueriesData<{ items?: RestaurantRef[] }>({ queryKey: queryKeys.viewer(viewer, 'profile-restaurants') })) {
        collect('profile', key, data?.items);
      }
      if (saved.length === 0) return undefined;
      for (const entry of saved) {
        cacheClient.setQueryData(entry.key, (current: any) => {
          const view = viewOf(entry, current);
          if (!view || !Array.isArray(view.list)) return current;
          return view.replace(view.list.filter(restaurant => restaurant.id !== restaurantId));
        });
      }
      return saved;
    },
    revert: (cacheClient, _variables, saved) => {
      if (!saved) return;
      for (const entry of saved) {
        cacheClient.setQueryData(entry.key, (current: any) => {
          const view = viewOf(entry, current);
          if (!view || !Array.isArray(view.list)) return current;
          if (view.list.some(restaurant => restaurant.id === entry.restaurant.id)) return current;
          const restored = [...view.list];
          restored.splice(Math.min(entry.index, restored.length), 0, entry.restaurant);
          return view.replace(restored);
        });
      }
    },
    event: 'restaurant',
    scope: [
      queryKeys.public('restaurants'),
      queryKeys.public('restaurants-nearby'),
      queryKeys.public('restaurants-map'),
      queryKeys.viewer(viewer, 'profile-restaurants'),
    ],
    action: 'delete-restaurant',
    resourceKey: ({ restaurantId }) => `restaurant:${restaurantId}`,
  });

  return { deleteRestaurant: (restaurantId: string) => mutate({ restaurantId }) };
}