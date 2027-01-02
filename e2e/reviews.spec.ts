import { test, expect, credentials } from './base';

test.describe('Reviews', () => {
  test('should display reviews on restaurant detail', async ({ page }) => {
    await page.goto('/restaurants/e2e00000-0000-4000-8000-000000000010');
    await expect(page.getByText('Comentario de teste E2E').first()).toBeVisible();
  });

  test('should show review form for authenticated users', async ({ page }) => {
    const { email, password } = credentials('E2E_ADMIN');
    test.skip(!email || !password, 'E2E_ADMIN_EMAIL/PASSWORD não definidos');
    await page.goto('/auth/signin');
    await page.locator('#email').fill(email!);
    await page.locator('#password').fill(password!);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL((url) => !url.pathname.startsWith('/auth/signin'));
    await page.goto('/restaurants/e2e00000-0000-4000-8000-000000000010');
    await page.getByRole('button', { name: 'Avaliar' }).first().click();
    await expect(page.locator('textarea').first()).toBeVisible();
  });

  test('should display star ratings', async ({ page }) => {
    await page.goto('/restaurants/e2e00000-0000-4000-8000-000000000010');
    await expect(page.locator('[class*="star"], [class*="rating"]').first()).toBeVisible();
  });
});

