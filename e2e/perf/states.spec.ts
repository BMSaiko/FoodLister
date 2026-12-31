import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import {
  FIXTURE_USER,
  SHIFT_SETTLE_MS,
  armShift,
  delayRsc,
  mockBackend,
  percentile,
  readShift,
  signIn,
  throttleCpu,
} from './interaction';

const RSC_DELAY_MS = 1500;
const LOADING_SIGNAL = '.animate-pulse, [role="status"]';
const MAIN_REPS = 10;
const INPUT_GRACE_MS = 1500;

interface RouteSpec {
  path: string;
  name: string;
  reps: number;
}

const ROUTES: RouteSpec[] = [
  { path: '/', name: 'Home', reps: MAIN_REPS },
  { path: '/restaurants', name: 'Restaurantes', reps: MAIN_REPS },
  { path: '/lists', name: 'Listas', reps: MAIN_REPS },
  { path: '/map', name: 'Mapa', reps: MAIN_REPS },
  { path: '/restaurants/restaurant-0', name: 'Restaurante [id]', reps: 1 },
  { path: '/lists/list-0', name: 'Lista [id]', reps: 1 },
  { path: '/feed', name: 'Feed', reps: 1 },
  { path: '/meals', name: 'Refeições', reps: 1 },
  { path: '/meals/meal-0', name: 'Refeição [id]', reps: 1 },
  { path: '/roulette', name: 'Roleta', reps: 1 },
  { path: '/notifications', name: 'Notificações', reps: 1 },
  { path: `/users/${FIXTURE_USER.id}`, name: 'Utilizador [id]', reps: 1 },
  { path: '/users/settings', name: 'Definições', reps: 1 },
];

interface Reading {
  skeletonMs: number | null;
  shift: number;
  titleDeltaY: number | null;
  titleDeltaWidth: number | null;
}

function titleBox(page: Page) {
  return page.evaluate(() => {
    const el = document.querySelector('h1');
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { y: rect.y, width: rect.width };
  });
}

async function measureOnce(context: BrowserContext, path: string): Promise<Reading> {
  const page = await context.newPage();
  await throttleCpu(page);
  await armShift(page);
  const startedAt = Date.now();
  const navigation = page.goto(path, { waitUntil: 'commit' });
  let skeletonMs: number | null = null;
  try {
    await page.locator(LOADING_SIGNAL).first().waitFor({ state: 'visible', timeout: 4000 });
    skeletonMs = Date.now() - startedAt;
  } catch {
    skeletonMs = null;
  }
  const skeletonTitle = await titleBox(page);
  await navigation;
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(SHIFT_SETTLE_MS);
  const contentTitle = await titleBox(page);
  const shift = await readShift(page);
  await page.close();
  return {
    skeletonMs,
    shift: Math.round(shift * 10000) / 10000,
    titleDeltaY:
      skeletonTitle && contentTitle ? Math.round((contentTitle.y - skeletonTitle.y) * 10) / 10 : null,
    titleDeltaWidth:
      skeletonTitle && contentTitle
        ? Math.round((contentTitle.width - skeletonTitle.width) * 10) / 10
        : null,
  };
}

function logRow(route: RouteSpec, readings: Reading[]): void {
  const skeletons = readings.map((r) => r.skeletonMs).filter((v): v is number => v !== null);
  const shifts = readings.map((r) => r.shift);
  const skeleton = skeletons.length
    ? `p50 ${percentile(skeletons, 0.5)} ms / p95 ${percentile(skeletons, 0.95)} ms`
    : 'sem skeleton';
  const shift = `p50 ${percentile(shifts, 0.5)} / pior ${Math.max(...shifts)}`;
  const delta = readings[readings.length - 1];
  console.log(
    `| ${route.name} | ${route.path} | ${skeleton} | ${shift} | ` +
      `título Δy ${delta.titleDeltaY ?? 'n/d'} px / Δlargura ${delta.titleDeltaWidth ?? 'n/d'} px |`,
  );
}

test.beforeEach(async ({ context }) => {
  await mockBackend(context);
  await signIn(context);
  await delayRsc(context, RSC_DELAY_MS);
});

for (const route of ROUTES) {
  test(`mede o antes de ${route.name}`, async ({ context }) => {
    const readings: Reading[] = [];
    for (let index = 0; index < route.reps; index += 1) {
      readings.push(await measureOnce(context, route.path));
    }
    logRow(route, readings);
    expect(readings.length).toBe(route.reps);
  });
}

test('detecta um salto de 20 px injetado', async ({ context }) => {
  const clean = await measureOnce(context, '/lists');
  const page = await context.newPage();
  await throttleCpu(page);
  await armShift(page);
  await page.goto('/lists', { waitUntil: 'commit' });
  await page.locator('main').first().waitFor({ state: 'visible', timeout: 4000 });
  await page.waitForFunction((after) => performance.now() > after, INPUT_GRACE_MS);
  await page.evaluate(() => {
    const spacer = document.createElement('div');
    spacer.style.height = '20px';
    document.querySelector('main')?.prepend(spacer);
  });
  await page.waitForTimeout(SHIFT_SETTLE_MS);
  const injected = await readShift(page);
  await page.close();
  console.log(
    `| salto injetado | limpo ${clean.shift} | injetado ${Math.round(injected * 10000) / 10000} |`,
  );
  expect(injected).toBeGreaterThan(clean.shift + 0.008);
});