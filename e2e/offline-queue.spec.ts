import { test, expect, type Page } from '@playwright/test';
import { pagedBackend } from './perf/backend';
import { FIXTURE_USER, profileOf, sessionFor, signIn } from './perf/interaction';
import { ORIGIN, startApp, type TestServer } from './pwaServer';

test.use({ baseURL: ORIGIN, serviceWorkers: 'block', viewport: { width: 390, height: 844 } });

let server: TestServer | null = null;

test.beforeEach(async () => {
  server = await startApp({});
});

test.afterEach(async () => {
  await server?.stop();
  server = null;
});

const toggle = (page: Page, id: string) => page.locator(`button#${id}:visible`);

test('a change made offline waits, survives a reload and reaches the server once', async ({ context, page }) => {
  await pagedBackend(context, FIXTURE_USER);
  await signIn(context, FIXTURE_USER);
  await context.route('**/auth/v1/**', route => route.fulfill({ json: sessionFor(FIXTURE_USER).user }));
  await context.route('**/rest/v1/profiles?*', route => route.fulfill({ json: profileOf(FIXTURE_USER) }));
  const writes: unknown[] = [];
  let reachable = false;
  await context.route('**/api/notifications/preferences', route => {
    const request = route.request();
    if (request.method() !== 'PUT') return route.fulfill({ json: { data: { weekly_digest: false, system_updates: true } } });
    if (!reachable) return route.abort('failed');
    writes.push(request.postDataJSON());
    return route.fulfill({ json: { data: {} } });
  });

  await page.goto('/users/settings/notifications');
  await expect(toggle(page, 'weekly_digest')).toHaveAttribute('aria-checked', 'false');
  await page.waitForLoadState('networkidle');

  await context.setOffline(true);
  await toggle(page, 'weekly_digest').click();
  await toggle(page, 'system_updates').click();
  await toggle(page, 'system_updates').click();
  await expect(toggle(page, 'weekly_digest')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText('por enviar', { exact: true })).toHaveCount(1);
  await expect(page.getByRole('status').filter({ hasText: '1 ação por enviar.' })).toBeVisible();

  await context.setOffline(false);
  await page.reload();
  await expect(page.getByText('por enviar', { exact: true })).toHaveCount(1);

  reachable = true;
  await expect(page.getByText('por enviar', { exact: true })).toHaveCount(0, { timeout: 40_000 });
  expect(writes).toEqual([{ weekly_digest: true }]);
  expect(await page.evaluate(() => sessionStorage.getItem('foodlister:offline-queue'))).toBeNull();
});
