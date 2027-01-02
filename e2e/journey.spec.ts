import { test, expect } from './base';

test('new account signs up, creates a restaurant and a list, reviews and schedules a meal', async ({ page }) => {
  test.setTimeout(180_000);
  const stamp = Date.now();
  const restaurant = `Journey Diner ${stamp}`;
  const list = `Journey List ${stamp}`;

  await page.route('**/api/osm/**', (route) => route.fulfill({ json: {} }));

  await page.goto('/auth/signup');
  await page.getByLabel('Email').fill(`journey.${stamp}@example.test`);
  await page.locator('#password').fill('e2e-local-password');
  await page.locator('#confirmPassword').fill('e2e-local-password');
  await page.getByRole('button', { name: 'Criar Conta' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/auth/signup'), { timeout: 30000 });
  if (new URL(page.url()).pathname.startsWith('/auth/signin')) {
    await page.getByLabel('Email').fill(`journey.${stamp}@example.test`);
    await page.locator('#password').fill('e2e-local-password');
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL((url) => !url.pathname.startsWith('/auth/'), { timeout: 30000 });
  }

  await page.goto('/restaurants/create');
  await page.locator('[name="name"]').fill(restaurant);
  await page.locator('[name="location"]').fill('Porto');
  for (let step = 1; step < 6; step++) await page.getByRole('button', { name: 'Seguinte' }).click();
  await page.getByRole('button', { name: 'Criar Restaurante' }).click();
  await expect(page.getByText('Restaurante criado com sucesso!')).toBeVisible({ timeout: 30000 });

  await page.goto('/lists/create');
  await page.getByPlaceholder('Ex: Melhores restaurantes italianos').fill(list);
  for (let step = 1; step < 3; step++) await page.getByRole('button', { name: 'Seguinte' }).click();
  await page.getByPlaceholder('Pesquisar por nome...').fill(restaurant);
  await expect(page.getByText(restaurant).first()).toBeVisible();
  await page.getByRole('button', { name: new RegExp(restaurant) }).or(page.getByText(restaurant).locator('xpath=ancestor::div[.//button][1]').getByRole('button')).first().click();
  for (let step = 3; step < 6; step++) await page.getByRole('button', { name: 'Seguinte' }).click();
  await page.getByRole('button', { name: 'Criar Lista' }).click();
  const listCreated = page.getByRole('dialog', { name: 'Celebração' });
  await listCreated.getByRole('link', { name: 'Ver Lista' }).or(page.getByRole('heading', { name: list })).first().click();
  await expect(page.getByText(restaurant).first()).toBeVisible({ timeout: 30000 });

  await page.getByRole('link', { name: new RegExp(restaurant) }).first().click();
  await page.waitForURL(/\/restaurants\/[^/]+$/, { timeout: 30000 });
  await page.getByRole('button', { name: /^(Avaliar|Fazer avaliação)$/ }).first().click();
  await page.getByTitle('Classificar 5 estrelas').click();
  await page.getByPlaceholder(/Partilha a tua experiência/).fill(`Journey review ${stamp}`);
  await page.getByRole('button', { name: 'Enviar Avaliação' }).click();
  await expect(page.getByText(`Journey review ${stamp}`)).toBeVisible({ timeout: 30000 });

  await page.getByRole('button', { name: /Agendar/ }).first().click();
  const schedule = page.getByRole('dialog', { name: 'Agendar refeição' });
  const inAWeek = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  await schedule.locator('input[type="date"]').fill(inAWeek);
  await schedule.locator('input[type="time"]').fill('20:30');
  await schedule.getByRole('button', { name: 'Próximo' }).click();
  await schedule.getByRole('button', { name: 'Próximo' }).click();
  await schedule.getByRole('button', { name: 'Agendar', exact: true }).click();
  await expect(page.getByText('Refeição agendada com sucesso!')).toBeVisible({ timeout: 30000 });

  await page.goto('/meals');
  await page.getByRole('link', { name: new RegExp(restaurant) }).first().click();
  await page.getByRole('button', { name: 'Editar refeição' }).click();
  const edit = page.getByRole('dialog', { name: 'Editar Refeição' });
  await edit.locator('input[type="time"]').fill('21:15');
  await edit.getByRole('button', { name: 'Guardar alterações' }).click();
  await expect(page.getByText('Refeição atualizada com sucesso!')).toBeVisible({ timeout: 30000 });
  await expect(page.getByText(/21:15/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Eliminar refeição' }).click();
  await page.getByRole('dialog', { name: 'Confirmar eliminação' }).getByRole('button', { name: 'Eliminar', exact: true }).click();
  await page.waitForURL(/\/meals$/, { timeout: 30000 });
  await expect(page.getByRole('link', { name: new RegExp(restaurant) })).toHaveCount(0);
});
