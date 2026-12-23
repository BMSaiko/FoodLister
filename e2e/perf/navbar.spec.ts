import { expect, test } from '@playwright/test';
import { delayRsc, mockBackend } from './interaction';

test('keeps the same navbar node while navigating', async ({ context, page }) => {
  await mockBackend(context);
  await delayRsc(context, 1500);
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const bar = page.locator('.bottom-tab-bar');
  await expect(bar).toBeVisible();
  await bar.evaluate((node) => node.setAttribute('data-probe', 'kept'));
  for (const href of ['/restaurants', '/map', '/lists', '/']) {
    await bar.locator(`a[href="${href}"]`).tap();
    await expect(page.locator('.bottom-tab-bar[data-probe="kept"]')).toBeVisible();
    await page.waitForURL((url) => url.pathname === href);
    await expect(page.locator('.bottom-tab-bar[data-probe="kept"]')).toBeInViewport();
  }
});
