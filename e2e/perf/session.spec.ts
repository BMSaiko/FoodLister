import { expect, test } from '@playwright/test';
import { mockBackend, signIn } from './interaction';

test('the navbar asks for the profile once per session', async ({ context, page }) => {
  await mockBackend(context);
  await signIn(context);
  const profileRequests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname === '/rest/v1/profiles' && url.searchParams.get('select')?.includes('user_id_code')) {
      profileRequests.push(url.search);
    }
  });
  await page.goto('/');
  await expect(page.locator('.bottom-tab-bar a[href="/users/FL000001"]')).toBeVisible();
  for (const href of ['/restaurants', '/map', '/lists', '/roulette', '/']) {
    await page.locator(`.bottom-tab-bar a[href="${href}"]`).tap();
    await page.waitForURL((url) => url.pathname === href);
    await page.waitForLoadState('networkidle');
  }
  expect(profileRequests).toHaveLength(1);
});
