import { test, expect, credentials, signIn } from './base';
import type { Page } from '@playwright/test';

const admin = credentials('E2E_ADMIN');
const user = credentials('E2E');

async function created(page: Page, url: string, data: object) {
  const response = await page.request.post(url, { data });
  expect(response.ok(), `${url} ${response.status()} ${await response.text()}`).toBeTruthy();
  return response.json();
}

test.describe('Administração', () => {
  test.skip(!admin.email || !admin.password || !user.email || !user.password, 'E2E_EMAIL/PASSWORD e E2E_ADMIN_* não definidos');

  test.beforeEach(async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept());
    await signIn(page, admin.email!, admin.password!);
  });

  test('um utilizador sem permissão não entra na administração', async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await signIn(page, user.email!, user.password!);
    await page.goto('/admin/users');
    await expect(page).not.toHaveURL(/\/admin/, { timeout: 30000 });
    expect((await page.request.get('/api/admin/users')).status()).toBe(403);
    await context.close();
  });

  test('apaga um restaurante e uma lista', async ({ page }) => {
    const restaurant = `Admin Delete Diner ${Date.now()}`;
    const list = `Admin Delete List ${Date.now()}`;
    await created(page, '/api/restaurants', { name: restaurant, location: 'Porto' });
    await page.goto('/lists/create');
    await page.getByPlaceholder('Ex: Melhores restaurantes italianos').fill(list);
    for (let step = 1; step < 6; step++) await page.getByRole('button', { name: 'Seguinte' }).click();
    await page.getByRole('button', { name: 'Criar Lista' }).click();
    await expect(page.getByRole('heading', { name: list })).toBeVisible({ timeout: 30000 });

    await page.goto('/admin/restaurants');
    await page.getByPlaceholder(/Pesquisar/).fill(restaurant);
    const remove = page.getByRole('button', { name: 'Eliminar', exact: true });
    await expect(page.getByRole('link', { name: restaurant })).toBeVisible();
    await expect(remove).toHaveCount(1);
    await remove.click();
    await expect(page.getByText(restaurant)).toHaveCount(0);

    await page.goto('/admin/lists');
    await page.getByPlaceholder(/Pesquisar/).fill(list);
    const listRow = page.getByRole('row').filter({ hasText: list });
    await listRow.getByRole('button', { name: 'Eliminar' }).click();
    await expect(page.getByText(list)).toHaveCount(0);
  });

  test('modera uma review e resolve um report', async ({ page }) => {
    const name = `Admin Moderation Diner ${Date.now()}`;
    const comment = `Review a moderar ${Date.now()}`;
    const body = await created(page, '/api/restaurants', { name, location: 'Porto' });
    const restaurantId = body.restaurant?.id ?? body.id;
    await created(page, '/api/reviews', { restaurant_id: restaurantId, rating: 2, comment });
    await created(page, '/api/reports', { target_type: 'restaurant', target_id: restaurantId, reason: 'spam', details: name });

    await page.goto('/admin/reviews');
    await page.getByPlaceholder('Pesquisar reviews...').fill(comment);
    await expect(page.getByText(comment)).toBeVisible();
    await page.getByTitle('Apagar review').first().click();
    await expect(page.getByText(comment)).toHaveCount(0);

    await page.goto('/admin/reports');
    const report = page.locator('li, tr, div').filter({ hasText: name }).filter({ has: page.getByRole('button', { name: 'Resolver' }) }).last();
    await report.getByRole('button', { name: 'Resolver' }).click();
    await expect(page.getByText(name)).toHaveCount(0);
  });

  test('desativa, reativa e promove um utilizador', async ({ page, browser }) => {
    const context = await browser.newContext();
    const fresh = await context.newPage();
    const email = `target.${Date.now()}@example.test`;
    await fresh.goto('/auth/signup');
    await fresh.getByLabel('Email').fill(email);
    await fresh.locator('#password').fill('e2e-local-password');
    await fresh.locator('#confirmPassword').fill('e2e-local-password');
    await fresh.getByRole('button', { name: 'Criar Conta' }).click();
    await fresh.waitForURL((url) => !url.pathname.startsWith('/auth/signup'), { timeout: 30000 });
    await context.close();

    await page.goto('/admin/users');
    const row = page.getByRole('row').filter({ hasText: email.split('@')[0] });
    await row.locator('[data-tooltip="Desativar utilizador"]').click();
    await page.getByRole('dialog').getByRole('button').last().click();
    await expect(row.getByText('Inativo').first()).toBeVisible();
    await row.locator('[data-tooltip="Reativar utilizador"]').click();
    await expect(row.getByText('Inativo')).toHaveCount(0);

    await row.getByTitle('Tornar admin').click();
    await page.reload();
    await expect(row.getByTitle('Remover admin')).toBeVisible({ timeout: 30000 });
    await row.getByTitle('Remover admin').click();
    await expect(row.getByTitle('Tornar admin')).toBeVisible();
  });

  test('vê o painel e as estatísticas', async ({ page }) => {
    for (const [path, heading] of [['/admin', /Dashboard|Painel|Admin/i], ['/admin/statistics', /Estat/i]] as const) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible({ timeout: 30000 });
    }
  });
});
