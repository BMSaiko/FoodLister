import { test, expect, credentials } from './base';

const PROFILE = '/users/e2e00000-0000-4000-8000-000000000001';

test.describe('Profile', () => {
  test('should redirect to login when unauthenticated', async ({ page }) => {
    await page.goto(PROFILE);
    await expect(page).toHaveURL(/auth\/signin/);
  });

  test.describe('authenticated', () => {
    const { email, password } = credentials('E2E');
    test.skip(!email || !password, 'E2E_EMAIL/PASSWORD não definidos');

    test.beforeEach(async ({ page }) => {
      await page.goto('/auth/signin');
      await page.locator('#email').fill(email!);
      await page.locator('#password').fill(password!);
      await page.locator('form button[type="submit"]').click();
      await page.waitForURL((url) => !url.pathname.startsWith('/auth/signin'));
      await page.goto(PROFILE);
    });

    test('should display profile for authenticated user', async ({ page }) => {
      await expect(page.getByRole('heading', { name: 'E2E User' })).toBeVisible();
    });

    test('should have navigation tabs on profile', async ({ page }) => {
      await expect(page.getByRole('tab').or(page.getByRole('button', { name: /^(Reviews|Listas|Avaliações)/ })).first()).toBeVisible();
    });

    test('should display user stats', async ({ page }) => {
      await expect(page.getByText(/Reviews|Avaliações/i).first()).toBeVisible();
    });
  });
});
