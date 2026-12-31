import { existsSync, readFileSync } from 'node:fs';
import type { BrowserContext, Page, Route } from '@playwright/test';

export const FEEDBACK_BUDGET_MS = 100;
export const INP_BUDGET_MS = 200;
export const CPU_SLOWDOWN = 4;
export const FINGER_HOLD_MS = 80;

const restaurants = Array.from({ length: 24 }, (_, index) => ({
  id: `restaurant-${index}`,
  name: `Restaurant ${index}`,
  description: 'Fixture restaurant',
  image_url: '',
  images: [],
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
}));

const lists = Array.from({ length: 8 }, (_, index) => ({
  id: `list-${index}`,
  name: `List ${index}`,
  description: 'Fixture list',
  created_at: `2026-01-${String(index + 1).padStart(2, '0')}T10:00:00+00:00`,
  restaurantCount: 3,
  restaurants: [],
  tags: [],
  is_public: true,
}));

function apiBody(pathname: string): unknown {
  if (pathname === '/api/restaurants') {
    return {
      data: restaurants,
      restaurants,
      total: restaurants.length,
      hasNext: false,
      pagination: { total: restaurants.length, hasNext: false, page: 1, limit: 24, totalPages: 1 },
    };
  }
  if (pathname === '/api/lists') return { data: lists, lists };
  return { data: [], items: [] };
}

export type BackendMode = 'data' | 'empty' | 'error';

export async function mockBackend(
  context: BrowserContext,
  mode: BackendMode = 'data',
  apiDelayMs = 0,
): Promise<void> {
  await context.route(
    (url) => url.hostname !== 'localhost',
    (route: Route) => {
      const url = new URL(route.request().url());
      if (url.pathname.startsWith('/auth/v1')) return route.fulfill({ status: 401, json: {} });
      if (url.pathname.startsWith('/rest/v1')) return route.fulfill({ status: 200, json: [] });
      return route.abort();
    },
  );
  await context.route(
    (url) => url.hostname === 'localhost' && url.pathname.startsWith('/api/'),
    async (route) => {
      if (apiDelayMs > 0) await new Promise((resolve) => setTimeout(resolve, apiDelayMs));
      if (mode === 'error') return route.fulfill({ status: 500, json: { error: 'mock failure' } });
      if (mode === 'empty') return route.fulfill({ status: 200, json: { data: [], items: [] } });
      return route.fulfill({ status: 200, json: apiBody(new URL(route.request().url()).pathname) });
    },
  );
}

export async function delayRsc(context: BrowserContext, ms: number): Promise<void> {
  await context.route(
    (url) => url.hostname === 'localhost' && url.searchParams.has('_rsc'),
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, ms));
      await route.continue().catch(() => undefined);
    },
  );
}

export async function throttleCpu(page: Page, rate: number = CPU_SLOWDOWN): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate });
}

export async function collectGarbage(page: Page): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('HeapProfiler.collectGarbage');
  await session.detach();
}

export async function restingPoint(page: Page, selector: string): Promise<{ x: number; y: number }> {
  await page.locator(selector).waitFor({ state: 'visible' });
  return page.evaluate(
    (target) =>
      new Promise<{ x: number; y: number }>((resolve) => {
        let previous = '';
        let stableFrames = 0;
        const check = () => {
          const box = document.querySelector(target)?.getBoundingClientRect();
          if (box) {
            const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
            const position = `${point.x},${point.y}`;
            const reachable = document.elementFromPoint(point.x, point.y)?.closest(target);
            stableFrames = reachable && position === previous ? stableFrames + 1 : 0;
            previous = position;
            if (stableFrames >= 2) return resolve(point);
          }
          requestAnimationFrame(check);
        };
        check();
      }),
    selector,
  );
}

export async function tapWithFinger(page: Page, point: { x: number; y: number }): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await new Promise((resolve) => setTimeout(resolve, FINGER_HOLD_MS));
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
}

export async function measureFeedback(
  page: Page,
  action: () => Promise<void>,
  visibleSignal: string,
): Promise<number> {
  await page.evaluate((selector) => {
    const target = window as unknown as { feedbackSample?: Promise<number> };
    target.feedbackSample = new Promise<number>((resolve) => {
      const events: PerformanceEventTiming[] = [];
      const eventObserver = new PerformanceObserver((list) => {
        events.push(...(list.getEntries() as PerformanceEventTiming[]));
      });
      eventObserver.observe({ type: 'event', durationThreshold: 16 } as PerformanceObserverInit);
      const presentationOf = (signalAt: number) => {
        const handled = events.filter((entry) => entry.processingStart <= signalAt);
        const latest = handled.sort((first, second) => second.processingStart - first.processingStart)[0];
        return latest ? latest.startTime + latest.duration : 0;
      };
      window.addEventListener(
        'pointerdown',
        (event) => {
          const finish = (signalAt: number, nextFrameAt: number) =>
            setTimeout(() => {
              eventObserver.disconnect();
              resolve(Math.max(nextFrameAt, presentationOf(signalAt)) - event.timeStamp);
            }, 100);
          const signalObserver = new MutationObserver(() => {
            if (!document.querySelector(selector)) return;
            signalObserver.disconnect();
            const signalAt = performance.now();
            requestAnimationFrame(() => requestAnimationFrame(() => finish(signalAt, performance.now())));
          });
          signalObserver.observe(document, { attributes: true, childList: true, subtree: true });
        },
        { capture: true, once: true },
      );
    });
  }, visibleSignal);
  await action();
  return page.evaluate(() => (window as unknown as { feedbackSample: Promise<number> }).feedbackSample);
}

export const SHIFT_SETTLE_MS = 1200;
export const SHIFT_WINDOW_MS = 2500;

export interface ShiftOptions {
  signal?: string;
  windowMs?: number;
  settleMs?: number;
}

export async function armShift(page: Page, options: ShiftOptions = {}): Promise<void> {
  const { signal, windowMs = SHIFT_WINDOW_MS, settleMs = SHIFT_SETTLE_MS } = options;
  await page.addInitScript(
    ({ signal: selector, windowMs: win, settleMs: settle }) => {
      const scope = window as unknown as {
        __shiftTotal: number;
        __shiftDone: Promise<number>;
      };
      scope.__shiftTotal = 0;
      scope.__shiftDone = new Promise<number>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          clearTimeout(fallback);
          requestAnimationFrame(() =>
            requestAnimationFrame(() => setTimeout(() => resolve(scope.__shiftTotal), settle)),
          );
        };
        const fallback = setTimeout(finish, win + 4000);
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const shift = entry as PerformanceEntry & { value?: number; hadRecentInput?: boolean };
            if (!shift.hadRecentInput && typeof shift.value === 'number') scope.__shiftTotal += shift.value;
          }
        }).observe({ type: 'layout-shift', buffered: true } as PerformanceObserverInit);
        if (selector) {
          const check = () => {
            if (settled) return;
            if (document.querySelector(selector)) {
              finish();
              return;
            }
            requestAnimationFrame(check);
          };
          check();
        } else {
          window.addEventListener('load', () => setTimeout(finish, win), { once: true });
        }
      });
    },
    { signal, windowMs, settleMs },
  );
}

export async function readShift(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __shiftDone: Promise<number> }).__shiftDone);
}

export async function measureShift(
  page: Page,
  action: () => Promise<void>,
  options: ShiftOptions = {},
): Promise<number> {
  await armShift(page, options);
  await action();
  return readShift(page);
}

const recordedInteractions = new WeakMap<Page, Map<string, number>>();

export async function watchInp(page: Page): Promise<void> {
  const interactions = new Map<string, number>();
  recordedInteractions.set(page, interactions);
  await page.exposeFunction('recordInteraction', (key: string, duration: number) => {
    interactions.set(key, Math.max(interactions.get(key) ?? 0, duration));
  });
  await page.addInitScript(() => {
    const { recordInteraction } = window as unknown as {
      recordInteraction: (key: string, duration: number) => Promise<void>;
    };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { interactionId?: number })[]) {
        if (!entry.interactionId) continue;
        void recordInteraction(`${performance.timeOrigin}:${entry.interactionId}`, entry.duration);
      }
    }).observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit);
  });
}

export async function collectInp(page: Page): Promise<number> {
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 100))),
  );
  return Math.max(0, ...(recordedInteractions.get(page)?.values() ?? []));
}

export function resetInp(page: Page): void {
  recordedInteractions.get(page)?.clear();
}

const CPU_PRESSURE_FILE = '/proc/pressure/cpu';

function cpuStallMicros(): number | null {
  if (!existsSync(CPU_PRESSURE_FILE)) return null;
  const total = /^some .*total=(\d+)/m.exec(readFileSync(CPU_PRESSURE_FILE, 'utf8'));
  return total ? Number(total[1]) : null;
}

export async function withCpuPressure<T>(
  measure: () => Promise<T>,
): Promise<{ value: T; pressure: number | null }> {
  const stallBefore = cpuStallMicros();
  const startedAt = performance.now();
  const value = await measure();
  const elapsedMicros = (performance.now() - startedAt) * 1000;
  const stallAfter = cpuStallMicros();
  if (stallBefore === null || stallAfter === null) return { value, pressure: null };
  return { value, pressure: Math.round(((stallAfter - stallBefore) / elapsedMicros) * 100) };
}

export function percentile(samples: number[], fraction: number): number {
  const sorted = [...samples].sort((first, second) => first - second);
  return Math.round(sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)]);
}

export interface FixtureUser {
  id: string;
  email: string;
  name: string;
  code: string;
}

export const FIXTURE_USER: FixtureUser = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'fixture@example.com',
  name: 'Fixture',
  code: 'FL000001',
};

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

const authUser = ({ id, email }: FixtureUser) => ({
  id,
  aud: 'authenticated',
  role: 'authenticated',
  email,
  email_confirmed_at: '2026-01-01T00:00:00Z',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-01-01T00:00:00Z',
});

export function sessionFor(user: FixtureUser) {
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  return {
    access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, exp: expiresAt })}.c2ln`,
    refresh_token: 'fixture-refresh',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    user: authUser(user),
  };
}

export const profileOf = (user: FixtureUser) => ({
  display_name: user.name,
  avatar_url: null,
  user_id_code: user.code,
  is_admin: false,
});

export async function signIn(context: BrowserContext, user: FixtureUser = FIXTURE_USER): Promise<void> {
  await context.addCookies([
    {
      name: 'sb-127-auth-token',
      value: `base64-${encode(sessionFor(user))}`,
      domain: 'localhost',
      path: '/',
    },
  ]);
  await context.route('**/auth/v1/user', (route) => route.fulfill({ json: authUser(user) }));
  await context.route('**/rest/v1/profiles?*', (route) => route.fulfill({ json: profileOf(user) }));
}
