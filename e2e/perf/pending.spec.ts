import { expect, test, type Page } from '@playwright/test';
import { delayRsc, mockBackend } from './interaction';

const RSC_DELAY_MS = 1500;
const progress = (page: Page) => page.getByRole('progressbar', { name: 'A carregar página' });

test.beforeEach(async ({ context }) => {
  await mockBackend(context);
});

test('tab stays marked and progress stays visible until the route commits', async ({ context, page }) => {
  await delayRsc(context, RSC_DELAY_MS);
  await page.goto('/novidades');
  await page.locator('.bottom-tab-bar a[href="/lists"]').tap();
  await expect(page.locator('.bottom-tab-bar a[href="/lists"].active')).toBeVisible({ timeout: 1000 });
  await expect(progress(page)).toBeAttached({ timeout: 1000 });
  await page.waitForURL('**/lists');
  await expect(page.locator('.bottom-tab-bar a[href="/lists"].active')).toBeVisible();
  await expect(progress(page)).toHaveCount(0);
});

test('a plain link shows progress until the route commits', async ({ context, page }) => {
  await delayRsc(context, RSC_DELAY_MS);
  await page.goto('/restaurants');
  const link = page.locator('a[href^="/restaurants/restaurant-"]').first();
  await expect(link).toBeVisible();
  await link.tap();
  await expect(progress(page)).toBeAttached({ timeout: 1000 });
  await page.waitForURL(/\/restaurants\/restaurant-/);
  await expect(progress(page)).toHaveCount(0);
});

test('visible tabs prefetch without touching the api or admin routes', async ({ page }) => {
  const prefetched: string[] = [];
  const api: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.searchParams.has('_rsc')) prefetched.push(url.pathname);
    if (url.pathname.startsWith('/api/')) api.push(url.pathname);
  });
  await page.goto('/novidades');
  await expect.poll(() => prefetched).toEqual(expect.arrayContaining(['/restaurants', '/map', '/lists']));
  await page.waitForLoadState('networkidle');
  expect(prefetched.filter((path) => path.startsWith('/admin'))).toEqual([]);
  expect(api.filter((path) => /^\/api\/(restaurants|lists)/.test(path))).toEqual([]);
});

test('the bar entry animation runs once per load', async ({ page }) => {
  await page.goto('/');
  const bar = page.locator('.bottom-tab-bar');
  await expect(bar).toBeInViewport();
  await page.waitForTimeout(1500);
  await bar.evaluate((node) => {
    const wrapper = node.parentElement as HTMLElement;
    const target = window as unknown as { barMoves: number };
    target.barMoves = 0;
    new MutationObserver(() => {
      target.barMoves += 1;
    }).observe(wrapper, { attributes: true, attributeFilter: ['style'] });
  });
  for (const href of ['/restaurants', '/lists', '/']) {
    await bar.locator(`a[href="${href}"]`).tap();
    await page.waitForURL((url) => url.pathname === href);
  }
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => (window as unknown as { barMoves: number }).barMoves)).toBe(0);
});
