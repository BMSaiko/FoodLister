import { test, expect, type Page } from '@playwright/test';
import { pagedBackend } from './perf/backend';
import { FIXTURE_USER, signIn } from './perf/interaction';
import { ORIGIN, startApp, startLegacyApp, type TestServer } from './pwaServer';

test.describe.configure({ mode: 'serial' });
test.use({ baseURL: ORIGIN, serviceWorkers: 'allow', viewport: { width: 390, height: 844 } });

let server: TestServer | null = null;

const serve = async (env: Record<string, string> = {}) => {
  await server?.stop();
  server = await startApp(env);
};

test.afterEach(async () => {
  await server?.stop();
  server = null;
});

const controlled = async (page: Page) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
    }
  });
};

const cachedPaths = (page: Page) =>
  page.evaluate(async () => {
    const entries: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) {
        entries.push(`${name} ${new URL(request.url).pathname}`);
      }
    }
    return entries;
  });

const ALLOWED = /^foodlister-(offline|static)-\S+ (\/offline(\.html|\.css|\.js|-tovi\.svg)|\/_next\/static\/.+)$/;

for (const path of ['/', '/restaurants', '/lists/abc']) {
  test(`offline visit to ${path} shows the offline page and recovers`, async ({ page, context }) => {
    await serve();
    await controlled(page);
    await page.addInitScript(() => {
      const violations: string[] = [];
      Object.assign(window, { violations });
      document.addEventListener('securitypolicyviolation', event => violations.push(`${event.violatedDirective} ${event.blockedURI}`));
    });
    await context.setOffline(true);
    const failed: string[] = [];
    page.on('requestfailed', request => failed.push(request.url()));
    const started = Date.now();
    const response = await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Estás sem ligação' })).toBeVisible();
    expect(Date.now() - started).toBeLessThan(1000);
    expect(response?.headers()['content-security-policy']).toContain("default-src 'self'");
    expect(await page.evaluate(() => (window as Window & { violations?: string[] }).violations)).toEqual([]);
    expect(failed.filter(url => url.includes('/offline'))).toEqual([]);
    const back = Date.now();
    await context.setOffline(false);
    await expect(page.getByRole('heading', { name: 'Estás sem ligação' })).toBeHidden({ timeout: 5000 });
    expect(Date.now() - back).toBeLessThan(5000);
    expect(new URL(page.url()).pathname).toBe(path);
  });
}

test('a stopped server shows the offline page in the chosen language and recovers', async ({ page }) => {
  await serve();
  await controlled(page);
  await page.evaluate(() => localStorage.setItem('foodlister_lang', 'en'));
  await server?.stop();
  await page.goto('/restaurants');
  await expect(page.getByRole('heading', { name: "You're offline" })).toBeVisible();
  await serve();
  await expect(page.getByRole('heading', { name: "You're offline" })).toBeHidden({ timeout: 8000 });
});

test('caches hold only the offline page and static assets', async ({ page }) => {
  await serve();
  await controlled(page);
  for (const path of ['/restaurants', '/lists', '/meals', '/notifications']) await page.goto(path);
  await page.evaluate(() => fetch('/api/restaurants').catch(() => null));
  const entries = await cachedPaths(page);
  expect(entries.length).toBeGreaterThan(4);
  expect(entries.filter(entry => !ALLOWED.test(entry))).toEqual([]);
  await page.evaluate(async () => {
    const names = await caches.keys();
    await (await caches.open(names[0])).put('/api/leak', new Response('secret'));
  });
  expect((await cachedPaths(page)).filter(entry => !ALLOWED.test(entry))).toHaveLength(1);
});

test('a new build waits for the person and reloads only when asked', async ({ page, context }) => {
  await serve({ PWA_BUILD_ID: 'build-a' });
  await controlled(page);
  const other = await context.newPage();
  await other.goto('/restaurants');
  await page.evaluate(() => Object.assign(window, { marker: true }));
  await serve({ PWA_BUILD_ID: 'build-b' });
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
  await expect(page.getByText('Nova versão disponível')).toBeVisible();
  expect(await page.evaluate(() => 'marker' in window)).toBe(true);
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Atualizar' }).click()]);
  expect(await page.evaluate(() => 'marker' in window)).toBe(false);
  await expect.poll(async () => (await cachedPaths(page)).some(entry => entry.startsWith('foodlister-offline-build-b'))).toBe(true);
  await other.locator('a[href="/lists"]:visible').first().click();
  await expect(other).toHaveURL(/\/lists$/);
});

test('replaces the legacy next-pwa worker and its caches', async ({ page }) => {
  server = await startLegacyApp();
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    for (const name of ['start-url', 'apis']) await (await caches.open(name)).put('/api/old', new Response('old'));
  });
  await serve();
  let loads = 0;
  page.on('load', () => (loads += 1));
  await page.goto('/');
  await expect.poll(async () => (await cachedPaths(page)).filter(entry => !ALLOWED.test(entry)), { timeout: 15000 }).toEqual([]);
  expect((await page.evaluate(() => caches.keys())).every(name => name.startsWith('foodlister-'))).toBe(true);
  await page.waitForTimeout(1000);
  expect(loads).toBe(1);
});

test('the kill switch unregisters the worker and empties the caches', async ({ page }) => {
  await serve();
  await controlled(page);
  await serve({ PWA_DISABLED: '1' });
  await page.reload();
  await page.reload();
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).length)).toBe(0);
  await expect(page.locator('body')).not.toBeEmpty();
});

test('serves the worker uncached as javascript', async ({ request }) => {
  for (const env of [{ PWA_DISABLED: '0' }, { PWA_DISABLED: '1' }]) {
    await serve(env);
    const response = await request.get('/sw.js');
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toBe('no-cache');
    expect(response.headers()['content-type']).toContain('javascript');
  }
});

test('keeps the screen and warns when a destination is tapped offline', async ({ page, context }) => {
  await serve();
  await controlled(page);
  await page.goto('/restaurants');
  await page.goto('/');
  await page.locator('a[href="/restaurants"]:visible').first().click();
  await expect(page).toHaveURL(/\/restaurants$/);
  await page.evaluate(() => Object.assign(window, { marker: true }));
  await context.setOffline(true);
  await expect(page.getByRole('status').filter({ hasText: 'Sem ligação.' })).toBeVisible({ timeout: 100 });
  await page.locator('a[href="/lists"]:visible').first().click();
  await expect(page.getByText('Precisas de ligação para abrir esta página.')).toBeVisible();
  await expect(page).toHaveURL(/\/restaurants$/);
  expect(await page.evaluate(() => 'marker' in window)).toBe(true);
  await context.setOffline(false);
  await expect(page.getByText('Ligação reposta')).toBeVisible();
});

test('going back offline shows the data kept in memory', async ({ page, context }) => {
  await pagedBackend(context, FIXTURE_USER);
  await signIn(context, FIXTURE_USER);
  await serve();
  await page.goto('/restaurants');
  const card = page.locator('a[href^="/restaurants/restaurant-"]:visible').first();
  await expect(card).toBeVisible();
  await page.waitForLoadState('networkidle');
  const href = await card.getAttribute('href');
  await card.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => Object.assign(window, { marker: true }));
  await context.setOffline(true);
  await page.goBack();
  await expect(page).toHaveURL(/\/restaurants$/);
  await expect(page.locator(`a[href="${href}"]:visible`).first()).toBeVisible();
  expect(await page.evaluate(() => 'marker' in window)).toBe(true);
});

test('the production build is installable', async ({ playwright }) => {
  await serve();
  const context = await playwright.chromium.launchPersistentContext('', { channel: 'chromium', serviceWorkers: 'allow' });
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(ORIGIN);
  await expect(page.locator('head link[rel="manifest"]')).toHaveCount(1);
  const session = await context.newCDPSession(page);
  const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');
  await context.close();
  expect(installabilityErrors).toEqual([]);
});
