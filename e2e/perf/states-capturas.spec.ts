import { mkdirSync } from 'node:fs';
import { test } from '@playwright/test';
import { FIXTURE_USER, SHIFT_SETTLE_MS, delayRsc, mockBackend, signIn, throttleCpu } from './interaction';

const RSC_DELAY_MS = 1500;
const LOADING_API_DELAY_MS = 2500;
const LOADING_SIGNAL = '.animate-pulse, [role="status"]';
const CAPTURAS_DIR = 'docs/reference/fluidez-capturas';

const LOADING_ROUTES = [
  '/',
  '/restaurants',
  '/restaurants/restaurant-0',
  '/lists',
  '/lists/list-0',
  '/feed',
  '/meals',
  '/meals/meal-0',
  '/map',
  '/roulette',
  '/notifications',
  `/users/${FIXTURE_USER.id}`,
  '/users/settings',
];

const EMPTY_ROUTES = ['/feed', '/meals', '/notifications', '/lists', '/restaurants', '/roulette'];

const ERROR_ROUTES = [
  '/',
  '/feed',
  '/lists',
  '/meals',
  '/map',
  '/restaurants',
  '/roulette',
  '/notifications',
  `/users/${FIXTURE_USER.id}`,
];

function slug(path: string): string {
  if (path === '/') return 'home';
  return path
    .replace(`/users/${FIXTURE_USER.id}`, 'users-id')
    .replace('/restaurants/restaurant-0', 'restaurants-id')
    .replace('/lists/list-0', 'lists-id')
    .replace('/meals/meal-0', 'meals-id')
    .replace(/^\//, '')
    .replace(/\//g, '-');
}

test.beforeAll(() => {
  mkdirSync(CAPTURAS_DIR, { recursive: true });
});

test.skip(!process.env.CAPTURAS, 'capturas: correr com CAPTURAS=1 npm run perf:nav');

for (const path of LOADING_ROUTES) {
  test(`captura carregamento ${path}`, async ({ context, page }) => {
    await mockBackend(context, 'data', LOADING_API_DELAY_MS);
    await signIn(context);
    await delayRsc(context, RSC_DELAY_MS);
    await throttleCpu(page);
    await page.goto(path, { waitUntil: 'commit' });
    await page
      .locator(LOADING_SIGNAL)
      .first()
      .waitFor({ state: 'visible', timeout: 4000 })
      .catch(() => undefined);
    await page.screenshot({ path: `${CAPTURAS_DIR}/${slug(path)}-carregamento.png` });
  });
}

for (const path of EMPTY_ROUTES) {
  test(`captura vazio ${path}`, async ({ context, page }) => {
    await mockBackend(context, 'empty');
    await signIn(context);
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(SHIFT_SETTLE_MS);
    await page.screenshot({ path: `${CAPTURAS_DIR}/${slug(path)}-vazio.png` });
  });
}

for (const path of ERROR_ROUTES) {
  test(`captura erro ${path}`, async ({ context, page }) => {
    await mockBackend(context, 'error');
    await signIn(context);
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(SHIFT_SETTLE_MS);
    await page.screenshot({ path: `${CAPTURAS_DIR}/${slug(path)}-erro.png` });
  });
}