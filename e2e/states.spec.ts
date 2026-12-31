import { expect, test, type Page } from '@playwright/test';
import { FIXTURE_USER, mockBackend, signIn } from './perf/interaction';

const TECH_TEXT = /API\s|\bFailed\b|\bHTTP\b|Error:|mock failure|\{"|\[\{/;

interface ErrorRoute {
  path: string;
  name: string;
  title: string;
}

const ERROR_ROUTES: ErrorRoute[] = [
  { path: '/', name: 'Home', title: 'Não conseguimos carregar os restaurantes' },
  { path: '/restaurants', name: 'Restaurantes', title: 'Não conseguimos carregar os restaurantes' },
  { path: '/lists', name: 'Listas', title: 'Não foi possível carregar as listas' },
  { path: '/meals', name: 'Refeições', title: 'Não foi possível carregar as refeições' },
  { path: '/restaurants/restaurant-0', name: 'Restaurante [id]', title: 'Não conseguimos carregar o restaurante' },
  { path: '/lists/list-0', name: 'Lista [id]', title: 'Não conseguimos carregar a lista' },
  { path: '/meals/meal-0', name: 'Refeição [id]', title: 'Não conseguimos carregar a refeição' },
  { path: '/feed', name: 'Feed', title: 'Não conseguimos carregar o feed' },
  { path: '/notifications', name: 'Notificações', title: 'Não conseguimos carregar as notificações' },
  { path: '/map', name: 'Mapa', title: 'Não conseguimos carregar o mapa' },
  { path: '/roulette', name: 'Roleta', title: 'Não conseguimos carregar os restaurantes' },
  { path: `/users/${FIXTURE_USER.id}`, name: 'Utilizador [id]', title: 'Não conseguimos carregar o perfil' },
];

interface NotFoundRoute {
  path: string;
  api: string;
  name: string;
  title: string;
  back: string;
  backHref: string;
}

const NOT_FOUND_ROUTES: NotFoundRoute[] = [
  { path: '/lists/list-404', api: '**/api/lists/list-404', name: 'Lista [id]', title: 'Lista não encontrada', back: 'Voltar às listas', backHref: '/lists' },
  { path: '/meals/meal-404', api: '**/api/meals/meal-404', name: 'Refeição [id]', title: 'Refeição não encontrada', back: 'Voltar às refeições', backHref: '/meals' },
  { path: '/restaurants/restaurant-404', api: '**/api/restaurants/restaurant-404', name: 'Restaurante [id]', title: 'Restaurante não encontrado', back: 'Ver restaurantes', backHref: '/restaurants' },
  { path: `/users/${FIXTURE_USER.id}-missing`, api: `**/api/users/${FIXTURE_USER.id}-missing`, name: 'Utilizador [id]', title: 'Perfil não encontrado', back: 'Explorar Restaurantes', backHref: '/restaurants' },
];

async function expectErrorScreen(page: Page, title: string) {
  await expect(page.getByText(title).first()).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole('button', { name: 'Tentar de novo' }).first()).toBeVisible();
  await expect(page.getByText(/n[ãa]o encontrad/i)).toHaveCount(0);
  const text = await page.evaluate(() => document.body.innerText);
  expect(text).not.toMatch(TECH_TEXT);
}

test.describe('erro de API (500)', () => {
  for (const route of ERROR_ROUTES) {
    test(`${route.name} mostra erro com «Tentar de novo», nunca «não encontrado»`, async ({ context }) => {
      await mockBackend(context, 'error');
      await signIn(context);
      const page = await context.newPage();
      await page.goto(route.path);
      await expectErrorScreen(page, route.title);
      await page.close();
    });
  }
});

test.describe('rede cortada', () => {
  for (const route of ERROR_ROUTES) {
    test(`${route.name} mostra erro com «Tentar de novo»`, async ({ context }) => {
      await mockBackend(context);
      await signIn(context);
      await context.route('**/api/**', (route) => route.abort());
      const page = await context.newPage();
      await page.goto(route.path);
      await expectErrorScreen(page, route.title);
      await page.close();
    });
  }
});

test('«Tentar de novo» recupera o conteúdo sem recarregar a página', async ({ context }) => {
  let fail = true;
  await mockBackend(context);
  await signIn(context);
  await context.route('**/api/restaurants**', async (route) => {
    if (fail) return route.fulfill({ status: 500, json: { error: 'mock failure' } });
    return route.fallback();
  });
  const page = await context.newPage();
  await page.goto('/restaurants');
  await expect(page.getByText(/Não conseguimos carregar os restaurantes/).first()).toBeVisible({ timeout: 20000 });
  await page.evaluate(() => {
    (window as unknown as { __alive: boolean }).__alive = true;
  });
  fail = false;
  await page.getByRole('button', { name: 'Tentar de novo' }).first().click();
  await expect(page.getByText(/Restaurant 0/).first()).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __alive: boolean }).__alive)).toBe(true);
  await page.close();
});

test.describe('não encontrado (404 da API)', () => {
  for (const route of NOT_FOUND_ROUTES) {
    test(`${route.name} mostra «não encontrado» sem «Tentar de novo» e com saída`, async ({ context }) => {
      await mockBackend(context);
      await signIn(context);
      await context.route(route.api, (route) => route.fulfill({ status: 404, json: { error: 'not found' } }));
      const page = await context.newPage();
      await page.goto(route.path);
      await expect(page.getByText(route.title).first()).toBeVisible({ timeout: 20000 });
      await expect(page.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0);
      await expect(page.getByRole('link', { name: route.back }).first()).toHaveAttribute('href', route.backHref);
      const text = await page.evaluate(() => document.body.innerText);
      expect(text).not.toMatch(TECH_TEXT);
      await page.close();
    });
  }
});

test('um URL inexistente responde 404 com a página da app', async ({ context }) => {
  await mockBackend(context);
  const page = await context.newPage();
  const response = await page.goto('/rota-que-nao-existe-xyz');
  expect(response?.status()).toBe(404);
  await expect(page.getByText(/Página não encontrada|Perfil não disponível/).first()).toBeVisible({ timeout: 20000 });
  await page.close();
});