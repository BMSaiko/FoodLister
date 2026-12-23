import { expect, test } from '@playwright/test';
import { mockBackend, signIn } from './interaction';

for (const width of [360, 375, 390]) {
  test(`the signed in header fits a ${width} px phone`, async ({ context, page }) => {
    await page.setViewportSize({ width, height: 844 });
    await mockBackend(context);
    await signIn(context);
    await page.goto('/lists');
    await expect(page.locator('.bottom-tab-bar a[href="/users/FL000001"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}
