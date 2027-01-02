import { test, expect } from './base';

test.describe('Lists', () => {
  test('should display lists page', async ({ page }) => {
    await page.goto('/lists');
    await expect(page).toHaveURL(/.*lists/);
    await expect(page.locator('h1, h2').first()).toBeVisible();
  });

  test('should display list of lists or empty state', async ({ page }) => {
    await page.goto('/lists');
    await expect(page.getByText('Lista que nao existe').first()).toBeVisible();
  });

  test('should have create list button', async ({ page }) => {
    await page.goto('/lists');
    await expect(page.getByRole('link', { name: /create|criar|nova|new/i }).first()).toBeVisible();
  });

  test('should navigate to create list page', async ({ page }) => {
    await page.goto('/lists');
    await page.waitForLoadState('networkidle');
    const createLink = page.getByRole('link', { name: /create|criar|nova|new/i }).first();
    await createLink.click();
    await expect(page).toHaveURL(/\/lists\/create$/, { timeout: 15000 });
  });

  test('should navigate to list detail', async ({ page }) => {
    await page.goto('/lists');
    await page.getByRole('link', { name: /Lista E2E/ }).first().click();
    await expect(page).toHaveURL(/\/lists\/(lista-e2e|e2e00000)/);
  });
});
