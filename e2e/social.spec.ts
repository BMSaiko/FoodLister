import { test, expect, credentials, signIn } from './base';

const { email, password } = credentials('E2E');
const admin = credentials('E2E_ADMIN');
const RESTAURANT = 'e2e00000-0000-4000-8000-000000000010';

test.describe('Ações do utilizador', () => {
  test.skip(!email || !password || !admin.email || !admin.password, 'E2E_EMAIL/PASSWORD e E2E_ADMIN_* não definidos');

  test('segue outro utilizador, dá gosto e comenta numa lista dele', async ({ page, browser }) => {
    await signIn(page, email!, password!);
    const me = await (await page.request.get('/api/users/me')).json();

    const other = await browser.newContext();
    const visitor = await other.newPage();
    await signIn(visitor, admin.email!, admin.password!);

    await page.goto('/lists');
    await page.getByRole('link', { name: /Lista E2E/ }).first().click();
    await page.waitForURL(/\/lists\/(lista-e2e|e2e00000)/);
    const listPath = new URL(page.url()).pathname;

    await visitor.goto(listPath);
    await visitor.getByTitle('Gosto nesta lista').click();
    await expect(visitor.getByTitle('Remover gosto')).toBeVisible();

    const comment = `Comentário e2e ${Date.now()}`;
    const input = visitor.getByPlaceholder(/Escrever comentário/);
    await input.fill(comment);
    await visitor.getByRole('button', { name: 'Enviar' }).click();
    await expect(visitor.getByText(comment)).toBeVisible();
    await visitor.reload();
    await expect(visitor.getByText(comment)).toBeVisible({ timeout: 30000 });
    await expect(visitor.getByTitle('Remover gosto')).toBeVisible();

    await visitor.goto(`/users/${me.userIdCode}`);
    await visitor.getByRole('button', { name: /^Seguir/ }).click();
    await expect(visitor.getByRole('button', { name: /^A Seguir/ })).toBeVisible();
    await visitor.reload();
    await visitor.getByRole('button', { name: /^A Seguir/ }).click();
    await expect(visitor.getByRole('button', { name: /^Seguir/ })).toBeVisible();

    visitor.on('dialog', (dialog) => dialog.accept());
    await visitor.goto(listPath);
    await visitor.getByTitle('Remover gosto').click();
    await expect(visitor.getByTitle('Gosto nesta lista')).toBeVisible();
    const row = visitor.getByText(comment).locator('xpath=ancestor::*[.//button[@aria-label="Editar comentário"]][1]');
    await row.getByRole('button', { name: 'Editar comentário' }).click();
    await visitor.getByRole('textbox', { name: 'Editar comentário' }).fill(`${comment} editado`);
    await visitor.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(visitor.getByText(`${comment} editado`)).toBeVisible();
    await visitor.getByText(`${comment} editado`).locator('xpath=ancestor::*[.//button[@aria-label="Eliminar comentário"]][1]').getByRole('button', { name: 'Eliminar comentário' }).click();
    await expect(visitor.getByText(comment)).toHaveCount(0);
    await other.close();
  });

  test('edita o perfil, as preferências de notificações e reporta um restaurante', async ({ page }) => {
    await signIn(page, email!, password!);

    const bio = `Bio e2e ${Date.now()}`;
    await page.goto('/users/settings');
    await page.locator('#settings-bio').fill(bio);
    await page.getByRole('button', { name: /Guardar/ }).click();
    await expect(page.getByText('Perfil atualizado!')).toBeVisible();
    await page.reload();
    await expect(page.locator('#settings-bio')).toHaveValue(bio, { timeout: 30000 });

    const loaded = page.waitForResponse((r) => r.url().includes('/api/notifications/preferences'));
    await page.goto('/users/settings/notifications');
    expect((await loaded).ok()).toBeTruthy();
    const toggle = page.getByRole('switch').first();
    const before = await toggle.getAttribute('aria-checked');
    const after = before === 'true' ? 'false' : 'true';
    const saved = page.waitForResponse((r) => r.url().includes('/api/notifications/preferences') && r.request().method() !== 'GET');
    await toggle.click();
    expect((await saved).ok()).toBeTruthy();
    await page.reload();
    await expect(page.getByRole('switch').first()).toHaveAttribute('aria-checked', after, { timeout: 30000 });

    await page.goto(`/restaurants/${RESTAURANT}`);
    await page.getByRole('button', { name: 'Reportar', exact: true }).first().click();
    await page.getByLabel('Dados errados').check();
    await page.getByRole('button', { name: 'Enviar report' }).click();
    await expect(page.getByText(/Report enviado|Já reportaste/)).toBeVisible();
  });

  test('a roleta sorteia um restaurante e leva à ficha', async ({ page }) => {
    await signIn(page, email!, password!);
    await page.goto('/roulette');
    await page.getByRole('button', { name: 'Girar roleta' }).click();
    const dialog = page.getByRole('dialog', { name: 'Roleta de restaurantes' });
    await dialog.getByRole('button', { name: 'Girar roleta' }).click();
    await dialog.getByRole('link', { name: 'Ver restaurante' }).or(dialog.getByRole('button', { name: 'Ver restaurante' })).click({ timeout: 30000 });
    await expect(page).toHaveURL(/\/restaurants\/[^/]+$/, { timeout: 30000 });
  });

  test('terminar sessão fecha o acesso ao perfil', async ({ page }) => {
    await signIn(page, email!, password!);
    await page.goto('/restaurants');
    await page.getByRole('button', { name: 'Menu do utilizador' }).click();
    await page.getByRole('button', { name: 'Sair' }).click();
    await page.waitForURL((url) => url.pathname === '/', { timeout: 30000 });
    await page.goto('/users/settings');
    await expect(page).toHaveURL(/\/auth\/signin/, { timeout: 30000 });
  });

  test('marca notificações como lidas e apaga uma', async ({ page }) => {
    await signIn(page, admin.email!, admin.password!);
    await page.goto('/notifications');
    const actions = page.getByRole('button', { name: 'Ações da notificação' });
    await expect(actions.first()).toBeVisible({ timeout: 30000 });
    const markAll = page.getByRole('button', { name: 'Marcar todas como lidas' }).first();
    if (await markAll.isVisible()) await markAll.click();
    await expect(page.getByRole('img', { name: 'Não lida' })).toHaveCount(0);
    const before = await actions.count();
    const deleted = page.waitForResponse((r) => r.url().includes('/api/notifications') && r.request().method() === 'DELETE');
    await actions.first().click();
    await page.getByText('Apagar notificação').click();
    const confirm = page.getByRole('button', { name: /Confirmar|Apagar\?/ });
    if (await confirm.isVisible()) await confirm.click();
    expect((await deleted).ok()).toBeTruthy();
    await page.reload();
    await expect(actions).toHaveCount(before - 1, { timeout: 30000 });
  });

  test('importa os dados de um link do Google Maps para o novo restaurante', async ({ page }) => {
    await page.route('**/nominatim.openstreetmap.org/**', (route) => route.fulfill({ json: { display_name: 'Rua E2E, Porto', address: { road: 'Rua E2E', city: 'Porto' } } }));
    await page.route('**/api/osm/**', (route) => route.fulfill({ json: { address: 'Rua E2E, Porto' } }));
    await signIn(page, email!, password!);
    await page.goto('/restaurants/create');
    await page.getByRole('button', { name: 'Google Maps' }).click();
    const dialog = page.getByRole('dialog', { name: 'Importar do Google Maps' });
    await dialog.getByPlaceholder(/Link do Google Maps/).fill('https://www.google.com/maps/place/Tasca+Importada/@41.15,-8.61,17z');
    await dialog.getByRole('button', { name: 'Extrair Informações' }).click();
    await dialog.getByRole('button', { name: 'Usar estas informações' }).click();
    await expect(page.locator('[name="name"]')).toHaveValue('Tasca Importada');
    await expect(page.locator('[name="location"]')).not.toHaveValue('');
  });
});
