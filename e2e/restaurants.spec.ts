import { test, expect } from './base';

test.describe('Restaurants', () => {
  test('should display restaurants page', async ({ page }) => {
    await page.goto('/restaurants');
    await expect(page).toHaveURL(/.*restaurants/);
    await expect(page.locator('h1, h2').first()).toBeVisible();
  });

  test('should display restaurant list or empty state', async ({ page }) => {
    await page.goto('/restaurants');
    await expect(page.getByText('Tasca E2E').first()).toBeVisible();
  });

  test('should have working search bar', async ({ page }) => {
    await page.goto('/restaurants');
    await page.getByRole('button', { name: 'Pesquisar' }).click();
    await page.getByRole('textbox', { name: 'Pesquisa global' }).fill('Tasca');
    await expect(page.getByRole('dialog').getByText('Tasca E2E').first()).toBeVisible();
  });

  test('should have filter options', async ({ page }) => {
    await page.goto('/restaurants');
    await expect(page.getByRole('button', { name: /filt/i }).first()).toBeVisible();
  });

  test('should navigate to restaurant detail', async ({ page }) => {
    await page.goto('/restaurants');
    await page.getByRole('link', { name: /Tasca E2E/ }).first().click();
    await expect(page).toHaveURL(/\/restaurants\/[a-zA-Z0-9-]+/);
  });
});

