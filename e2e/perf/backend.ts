import type { BrowserContext, Route } from '@playwright/test';
import { FIXTURE_USER, mockBackend, type FixtureUser } from './interaction';

export const RESTAURANT_PAGES = 3;
const RESTAURANT_PAGE_SIZE = 21;
const FEED_PAGE_SIZE = 15;
const FEED_PAGES = 2;
const IMAGE = '/placeholder-restaurant.jpg';
const CREATED_AT = '2026-01-10T10:00:00+00:00';

const range = (length: number) => Array.from({ length }, (_, index) => index);

const restaurant = (index: number) => ({
  id: `restaurant-${index}`,
  slug: `restaurant-${index}`,
  name: `Restaurant ${String(index).padStart(2, '0')}`,
  description: 'Fixture restaurant',
  image_url: IMAGE,
  images: [IMAGE],
  display_image_index: 0,
  location: 'Porto',
  latitude: 41.15 + index / 1000,
  longitude: -8.61 - index / 1000,
  price_per_person: 15,
  rating: 4,
  review_count: 2,
  cuisine_types: [],
  dietary_options: [],
  features: [],
  visited: false,
  created_at: CREATED_AT,
});

const catalogue = range(RESTAURANT_PAGES * RESTAURANT_PAGE_SIZE).map(restaurant);

const list = (index: number, owner: FixtureUser) => ({
  id: `list-${index}`,
  name: `List ${index} of ${owner.name}`,
  description: 'Fixture list',
  created_at: CREATED_AT,
  creator_id: owner.id,
  creator_name: owner.name,
  userRole: 'owner',
  is_public: true,
  tags: [],
  restaurantCount: 24,
});

const meal = (index: number, owner: FixtureUser) => ({
  id: `meal-${index}`,
  organizer_id: owner.id,
  organizer: { id: owner.id, display_name: owner.name, avatar_url: null },
  restaurant_id: `restaurant-${index}`,
  restaurant: { ...restaurant(index), image: IMAGE, name: `Meal ${index} of ${owner.name}` },
  meal_type: 'dinner',
  meal_date: `2099-01-${String(index + 1).padStart(2, '0')}`,
  meal_time: '20:00:00',
  participant_count: 2,
  participants: [],
});

const profile = (owner: FixtureUser) => ({
  id: owner.id,
  userIdCode: owner.code,
  name: owner.name,
  profileImage: null,
  publicProfile: true,
  accessLevel: 'full',
  isOwnProfile: true,
  stats: {
    totalReviews: 0,
    totalLists: 0,
    totalRestaurantsAdded: 24,
    totalFollowers: 0,
    joinedDate: CREATED_AT,
  },
  recentReviews: [],
  recentLists: [],
});

const feedItem = (index: number) => ({
  id: `feed-${index}`,
  type: 'review',
  actor: { name: `Actor ${index}`, avatar: null, user_id_code: `FL9${String(index).padStart(5, '0')}` },
  text: `reviewed restaurant ${index}`,
  link: `/restaurants/restaurant-${index}`,
  images: [],
  createdAt: CREATED_AT,
});

function pageOf<T>(items: T[], url: URL, fallbackSize: number) {
  const page = Number(url.searchParams.get('page') ?? 1);
  const limit = url.searchParams.get('limit');
  const size = limit === 'all' ? items.length : Number(limit ?? fallbackSize);
  return { items: items.slice((page - 1) * size, page * size), hasNext: page * size < items.length };
}

function respond(url: URL, viewer: FixtureUser | null): unknown {
  const path = url.pathname;
  const owner = viewer ?? FIXTURE_USER;
  const id = path.split('/')[3];

  if (path === '/api/restaurants') {
    const { items, hasNext } = pageOf(catalogue, url, RESTAURANT_PAGE_SIZE);
    return { restaurants: items, pagination: { hasNext, total: catalogue.length } };
  }
  if (/^\/api\/restaurants\/restaurant-\d+$/.test(path)) {
    return { restaurant: { ...restaurant(Number(id.split('-')[1])), lists: [] } };
  }
  if (path === '/api/home/stats') {
    return {
      data: { restaurants: catalogue.length, users: 10, reviews: 20, avgRating: 4, topRestaurants: catalogue.slice(0, 10) },
    };
  }
  if (path === '/api/reviews') return { reviews: [] };
  if (path === '/api/lists') return { lists: viewer ? range(30).map((index) => list(index, viewer)) : [] };
  if (/^\/api\/lists\/list-\d+$/.test(path)) {
    const restaurants = catalogue.slice(0, 24).map((item) => ({
      ...item,
      restaurant_features: [],
      restaurant_dietary_options: [],
      restaurant_cuisine_types: [],
    }));
    return { list: { ...list(Number(id.split('-')[1]), owner), restaurants } };
  }
  if (path === '/api/feed') {
    const { items, hasNext } = pageOf(range(FEED_PAGES * FEED_PAGE_SIZE).map(feedItem), url, FEED_PAGE_SIZE);
    return { data: items, hasMore: hasNext };
  }
  if (path === '/api/meals/scheduled') {
    const meals = viewer ? range(20).map((index) => meal(index, viewer)) : [];
    return { meals, data: meals, total: meals.length };
  }
  if (/^\/api\/meals\/meal-\d+$/.test(path)) {
    const found = meal(Number(id.split('-')[1]), owner);
    return { data: found, meal: found };
  }
  if (/^\/api\/users\/[^/]+$/.test(path)) return profile(owner);
  if (/^\/api\/users\/[^/]+\/restaurants$/.test(path)) return { data: catalogue.slice(0, 24), nextCursor: null };
  if (/^\/api\/users\/[^/]+\/follow$/.test(path)) return { following: false, followers: 0 };
  return { data: [], items: [], nextCursor: null };
}

export interface Backend {
  requests: string[];
  setDelay(ms: number): void;
  setViewer(user: FixtureUser | null): void;
  hold(pathname: string): { arrived: Promise<void>; release: () => void };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function pagedBackend(
  context: BrowserContext,
  initialViewer: FixtureUser | null = null,
): Promise<Backend> {
  const requests: string[] = [];
  const held = new Map<string, { arrive: () => void; released: Promise<void> }>();
  let delay = 0;
  let viewer = initialViewer;

  await mockBackend(context);
  await context.route(
    (url) => url.hostname === 'localhost' && url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const url = new URL(route.request().url());
      requests.push(`${url.pathname}${url.search}`);
      const json = respond(url, viewer);
      const gate = held.get(url.pathname);
      if (gate) {
        held.delete(url.pathname);
        gate.arrive();
        await gate.released;
      }
      if (delay > 0) await wait(delay);
      await route.fulfill({ status: 200, json }).catch(() => undefined);
    },
  );
  await context.route(
    (url) => url.hostname === 'localhost' && url.searchParams.has('_rsc'),
    async (route) => {
      if (delay > 0) await wait(delay);
      await route.continue().catch(() => undefined);
    },
  );

  return {
    requests,
    setDelay: (ms) => {
      delay = ms;
    },
    setViewer: (user) => {
      viewer = user;
    },
    hold: (pathname) => {
      let arrive = () => {};
      let release = () => {};
      const arrived = new Promise<void>((resolve) => {
        arrive = resolve;
      });
      const released = new Promise<void>((resolve) => {
        release = resolve;
      });
      held.set(pathname, { arrive, released });
      return { arrived, release };
    },
  };
}
