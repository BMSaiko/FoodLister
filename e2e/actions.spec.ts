import { test, expect, credentials, signIn } from './base';
import type { Page } from '@playwright/test';

const owner = credentials('E2E');
const guest = credentials('E2E_ADMIN');
const IMAGE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpgFgAAAABJRU5ErkJggg==', 'base64');

async function createRestaurant(page: Page, name: string) {
  const response = await page.request.post('/api/restaurants', { data: { name, location: 'Porto' } });
  expect(response.ok(), await response.text()).toBeTruthy();
  const body = await response.json();
  return (body.restaurant?.id ?? body.data?.id ?? body.id) as string;
}

async function createList(page: Page, name: string, restaurant: string) {
  await page.goto('/lists/create');
  await page.getByPlaceholder('Ex: Melhores restaurantes italianos').fill(name);
  for (let step = 1; step < 3; step++) await page.getByRole('button', { name: 'Seguinte' }).click();
  await page.getByPlaceholder('Pesquisar por nome...').fill(restaurant);
  await page.getByRole('button', { name: new RegExp(restaurant) }).or(page.getByText(restaurant).locator('xpath=ancestor::div[.//button][1]').getByRole('button')).first().click();
  for (let step = 3; step < 6; step++) await page.getByRole('button', { name: 'Seguinte' }).click();
  await page.getByRole('button', { name: 'Criar Lista' }).click();
  await page.waitForURL(/\/lists\/(?!create)[^/]+$/, { timeout: 30000 });
  return new URL(page.url()).pathname;
}

test.describe('Editar, apagar e colaborar', () => {
  test.skip(!owner.email || !owner.password || !guest.email || !guest.password, 'E2E_EMAIL/PASSWORD e E2E_ADMIN_* não definidos');

  test.beforeEach(async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept());
    await signIn(page, owner.email!, owner.password!);
  });

  test('edita um restaurante com foto e edita e apaga a própria review', async ({ page }) => {
    const stamp = Date.now();
    const id = await createRestaurant(page, `Edit Diner ${stamp}`);
    await page.route('**/api/upload', (route) => route.fulfill({ json: { url: '/icon.png', secure_url: '/icon.png', data: { url: '/icon.png' } } }));

    await page.goto(`/restaurants/${id}/edit`);
    await page.locator('[name="name"]').fill(`Edited Diner ${stamp}`);
    for (let step = 1; step < 5; step++) await page.getByRole('button', { name: 'Seguinte' }).click();
    const uploaded = page.waitForRequest('**/api/upload');
    await page.locator('input[type="file"]').first().setInputFiles({ name: 'dish.png', mimeType: 'image/png', buffer: IMAGE });
    await uploaded;
    await page.getByRole('button', { name: 'Seguinte' }).click();
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.getByText('Restaurante atualizado com sucesso!')).toBeVisible({ timeout: 30000 });

    await page.goto(`/restaurants/${id}`);
    await expect(page.getByRole('heading', { level: 1, name: `Edited Diner ${stamp}` })).toBeVisible({ timeout: 30000 });
    await page.getByRole('button', { name: /^(Avaliar|Fazer avaliação)$/ }).first().click();
    await page.getByTitle('Classificar 3 estrelas').click();
    await page.getByPlaceholder(/Partilha a tua experiência/).fill(`Before ${stamp}`);
    await page.getByRole('button', { name: 'Enviar Avaliação' }).click();
    await expect(page.getByText(`Before ${stamp}`)).toBeVisible();

    await page.getByRole('button', { name: 'Editar', exact: true }).last().click();
    await page.getByPlaceholder(/Partilha a tua experiência/).fill(`After ${stamp}`);
    await page.getByRole('button', { name: 'Atualizar Avaliação' }).click();
    await page.reload();
    await expect(page.getByText(`After ${stamp}`)).toBeVisible({ timeout: 30000 });

    await page.getByRole('button', { name: 'Eliminar', exact: true }).last().click();
    await expect(page.getByText(`After ${stamp}`)).toHaveCount(0);
  });

  test('edita, duplica, retira um restaurante e apaga uma lista', async ({ page }) => {
    const stamp = Date.now();
    const restaurant = `List Diner ${stamp}`;
    await createRestaurant(page, restaurant);
    const path = await createList(page, `Own List ${stamp}`, restaurant);

    await page.goto(`${path}/edit`);
    await page.getByPlaceholder('Ex: Melhores restaurantes italianos').fill(`Renamed List ${stamp}`);
    for (let step = 1; step < 6; step++) await page.getByRole('button', { name: 'Seguinte' }).click();
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.getByText('Lista atualizada com sucesso!')).toBeVisible({ timeout: 30000 });

    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: `Renamed List ${stamp}` })).toBeVisible({ timeout: 30000 });
    await page.getByRole('button', { name: `Remover ${restaurant}` }).click({ force: true });
    await expect(page.getByText('Não há restaurantes nesta lista')).toBeVisible();

    await page.getByLabel('Mais ações').click();
    await page.getByRole('button', { name: 'Duplicar lista' }).click();
    await expect(page.getByText('Lista duplicada!')).toBeVisible({ timeout: 30000 });
    await page.waitForURL((url) => url.pathname !== path && url.pathname.startsWith('/lists/'), { timeout: 30000 });
    const copy = new URL(page.url()).pathname;

    await page.getByLabel('Mais ações').click();
    await page.getByRole('button', { name: 'Eliminar lista' }).click();
    await page.waitForURL(/\/lists$/, { timeout: 30000 });
    await page.goto(copy);
    await expect(page.getByText('Lista não encontrada')).toBeVisible({ timeout: 30000 });
  });

  test('convida um colaborador e um participante, que aceita a refeição', async ({ page, browser }) => {
    const stamp = Date.now();
    const restaurant = `Shared Diner ${stamp}`;
    const id = await createRestaurant(page, restaurant);
    const path = await createList(page, `Shared List ${stamp}`, restaurant);

    await page.getByRole('button', { name: 'Convidar' }).click();
    await page.getByPlaceholder(/Pesquisar por nome ou código/).fill('E2E Admin');
    await page.getByRole('button', { name: /E2E Admin/ }).click();
    await page.getByRole('button', { name: 'Adicionar' }).click();
    await expect(page.getByRole('button', { name: 'Remover E2E Admin' })).toBeVisible();

    await page.goto(`/restaurants/${id}`);
    await page.getByRole('button', { name: /Agendar/ }).first().click();
    const schedule = page.getByRole('dialog', { name: 'Agendar refeição' });
    await schedule.locator('input[type="date"]').fill(new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10));
    await schedule.locator('input[type="time"]').fill('13:00');
    await schedule.getByRole('button', { name: 'Próximo' }).click();
    await schedule.getByPlaceholder(/Pesquisar por nome ou código/).fill('E2E Admin');
    await schedule.getByRole('button', { name: /E2E Admin/ }).first().click();
    await schedule.getByRole('button', { name: 'Próximo' }).click();
    await schedule.getByRole('button', { name: 'Agendar', exact: true }).click();
    await expect(page.getByText('Refeição agendada com sucesso!')).toBeVisible({ timeout: 30000 });

    const context = await browser.newContext();
    const invited = await context.newPage();
    await signIn(invited, guest.email!, guest.password!);
    await invited.goto(path);
    await expect(invited.getByRole('heading', { level: 1, name: `Shared List ${stamp}` })).toBeVisible({ timeout: 30000 });
    await invited.goto('/meals');
    await invited.getByRole('link', { name: new RegExp(restaurant) }).click();
    await invited.getByRole('button', { name: 'Confirmar Presença' }).click();
    await expect(invited.getByRole('button', { name: 'Aceite ✓' })).toBeVisible({ timeout: 30000 });
    await invited.getByRole('button', { name: 'Recusar' }).click();
    await expect(invited.getByRole('button', { name: 'Recusado ✓' })).toBeVisible({ timeout: 30000 });
    await context.close();

    await page.goto(path);
    await page.getByRole('button', { name: 'Remover E2E Admin' }).click();
    await expect(page.getByText('Nenhum colaborador nesta lista')).toBeVisible();
  });
});
