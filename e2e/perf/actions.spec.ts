import { expect, test, type Page } from '@playwright/test';
import { pagedBackend } from './backend';
import {
  FEEDBACK_BUDGET_MS,
  FIXTURE_USER,
  INP_BUDGET_MS,
  collectInp,
  measureFeedback,
  percentile,
  resetInp,
  restingPoint,
  signIn,
  tapWithFinger,
  throttleCpu,
  watchInp,
  withCpuPressure,
} from './interaction';

const DELAY_MS = 1500;
const SAMPLES = Number(process.env.PERF_SAMPLES ?? 10);
const GONE_TIMEOUT_MS = 20000;
const RETRY_WARNING = 'Tentar de novo';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function tapAt(page: Page, selector: string): Promise<void> {
  await tapWithFinger(page, await restingPoint(page, selector));
}

async function markVisible(page: Page, selector: string, probe: string): Promise<void> {
  await page.evaluate(
    ({ selector, probe }) => {
      const target = [...document.querySelectorAll(selector)].find(
        (element) => element.getClientRects().length > 0,
      );
      if (!target) throw new Error(`no visible element for ${selector}`);
      target.setAttribute('data-probe', probe);
    },
    { selector, probe },
  );
}

async function markByText(page: Page, role: string, text: string, probe: string): Promise<void> {
  await page.evaluate(
    ({ role, text, probe }) => {
      const items = [...document.querySelectorAll(`[role="${role}"]`)];
      const target = items.find((element) => element.textContent?.includes(text));
      if (!target) throw new Error(`no ${role} with text ${text}`);
      target.setAttribute('data-probe', probe);
    },
    { role, text, probe },
  );
}

async function measureGone(page: Page, selector: string, action: () => Promise<void>): Promise<number> {
  await page.evaluate(
    ({ selector, timeout }) => {
      const target = window as unknown as { goneSample?: Promise<number> };
      target.goneSample = new Promise<number>((resolve) => {
        const deadline = performance.now() + timeout;
        window.addEventListener(
          'pointerdown',
          (event) => {
            const check = () => {
              if (!document.querySelector(selector)) {
                requestAnimationFrame(() => resolve(performance.now() - event.timeStamp));
                return;
              }
              if (performance.now() > deadline) {
                resolve(-1);
                return;
              }
              requestAnimationFrame(check);
            };
            requestAnimationFrame(check);
          },
          { capture: true, once: true },
        );
      });
    },
    { selector, timeout: GONE_TIMEOUT_MS },
  );
  await action();
  const value = await page.evaluate(() => (window as unknown as { goneSample?: Promise<number> }).goneSample);
  return value === undefined || value < 0 ? Number.POSITIVE_INFINITY : value;
}

function captureConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

const retryWarnings = (page: Page) =>
  page.locator('.Toastify__toast').filter({ hasText: RETRY_WARNING }).count();

const notification = (index: number) => ({
  id: `notif-${index}`,
  user_id: FIXTURE_USER.id,
  type: 'like',
  title: `Notificacao ${index}`,
  message: 'Mensagem de exemplo para a mediacao',
  link: null,
  read: false,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
});

const notificationsBody = () => ({ data: [notification(1), notification(2)], unreadCount: 2 });

const mealDetail = (accepted: boolean) => ({
  id: 'meal-0',
  restaurantId: 'restaurant-0',
  organizerId: 'organizer-0',
  mealDate: '2099-01-15',
  mealTime: '20:00:00',
  mealType: 'jantar',
  durationMinutes: 120,
  googleCalendarLink: null,
  createdAt: '2026-01-10T10:00:00+00:00',
  restaurant: {
    id: 'restaurant-0',
    name: 'Restaurant 00',
    location: 'Porto',
    description: 'Fixture restaurant',
    image: '/placeholder-restaurant.jpg',
  },
  organizer: {
    userId: 'organizer-0',
    displayName: 'Organizador',
    avatarUrl: null,
    userIdCode: 'FL000002',
  },
  participants: [
    {
      id: 'participant-0',
      userId: FIXTURE_USER.id,
      status: accepted ? 'accepted' : 'pending',
      profile: {
        userId: FIXTURE_USER.id,
        displayName: FIXTURE_USER.name,
        avatarUrl: null,
        userIdCode: FIXTURE_USER.code,
      },
    },
  ],
  isOrganizer: false,
  participantStatus: accepted ? 'accepted' : 'pending',
});

test.beforeEach(async ({ page }) => {
  await watchInp(page);
  await throttleCpu(page);
});

test('like feedback on a list stays within the budget', async ({ context, page }) => {
  test.setTimeout(600000);
  await pagedBackend(context, FIXTURE_USER);
  await signIn(context);
  await context.route(
    (url) => url.hostname === 'localhost' && url.pathname === '/api/lists/list-1/like',
    async (route) => {
      if (route.request().method() === 'POST') {
        await wait(DELAY_MS);
        await route.fulfill({ status: 200, json: { count: 13, liked: true } }).catch(() => undefined);
        return;
      }
      await route.fulfill({ status: 200, json: { count: 12, liked: false } }).catch(() => undefined);
    },
  );

  const button = 'button[title="Gosto nesta lista"]';
  await page.goto('/lists/list-1');
  await page.locator(button).waitFor();
  await tapAt(page, button);
  const samples: number[] = [];
  const pressures: number[] = [];
  for (let index = 0; index < SAMPLES; index += 1) {
    await page.goto('/lists/list-1');
    await page.locator(button).waitFor();
    await page.waitForLoadState('networkidle');
    const { value, pressure } = await withCpuPressure(() =>
      measureFeedback(page, () => tapAt(page, button), 'button[title="Remover gosto"]'),
    );
    samples.push(value);
    pressures.push(pressure ?? -1);
  }
  console.log(
    `action ${JSON.stringify({
      action: 'like',
      p50: percentile(samples, 0.5),
      p95: percentile(samples, 0.95),
      samples: samples.map((sample) => Math.round(sample)),
      pressure: pressures,
    })}`,
  );
  expect.soft(percentile(samples, 0.95), 'feedback').toBeLessThan(FEEDBACK_BUDGET_MS);
});

test('add-to-list feedback stays within the budget', async ({ context, page }) => {
  test.setTimeout(600000);
  await pagedBackend(context, FIXTURE_USER);
  await signIn(context);
  await context.route(
    (url) => url.hostname === '127.0.0.1' && url.pathname.startsWith('/rest/v1/lists'),
    (route) => route.fulfill({ status: 200, json: [{ id: 'list-0', name: 'List 0' }] }).catch(() => undefined),
  );
  await context.route(
    (url) => url.hostname === 'localhost' && url.pathname === '/api/lists/list-0/restaurants',
    async (route) => {
      if (route.request().method() !== 'POST') {
        await route.fulfill({ status: 200, json: {} }).catch(() => undefined);
        return;
      }
      await wait(DELAY_MS);
      await route.fulfill({ status: 201, json: {} }).catch(() => undefined);
    },
  );

  const moreButton = 'button[aria-label="Mais ações"]';
  const addButton = 'button[aria-haspopup="menu"]:not([aria-label])';
  const samples: number[] = [];
  const pressures: number[] = [];
  for (let index = 0; index < SAMPLES; index += 1) {
    await page.goto('/restaurants/restaurant-0');
    await page.locator(moreButton).waitFor();
    await page.waitForLoadState('networkidle');
    await tapAt(page, moreButton);
    await page.waitForFunction(
      (selector) =>
        [...document.querySelectorAll(selector)].some((element) => element.getClientRects().length > 0),
      addButton,
      { timeout: 10000 },
    );
    await markVisible(page, addButton, 'add-button');
    await tapAt(page, '[data-probe="add-button"]');
    await page.locator('[role="menuitem"]').first().waitFor();
    await markByText(page, 'menuitem', 'List 0', 'add-item');
    const { value, pressure } = await withCpuPressure(() =>
      measureFeedback(page, () => tapAt(page, '[data-probe="add-item"]'), '.Toastify__toast--success'),
    );
    samples.push(value);
    pressures.push(pressure ?? -1);
  }
  console.log(
    `action ${JSON.stringify({
      action: 'add-to-list',
      p50: percentile(samples, 0.5),
      p95: percentile(samples, 0.95),
      samples: samples.map((sample) => Math.round(sample)),
      pressure: pressures,
    })}`,
  );
  expect.soft(percentile(samples, 0.95), 'feedback').toBeLessThan(FEEDBACK_BUDGET_MS);
});

test('meal acceptance feedback stays within the budget', async ({ context, page }) => {
  test.setTimeout(600000);
  await pagedBackend(context, FIXTURE_USER);
  await signIn(context);
  await context.route(
    (url) => url.hostname === 'localhost' && url.pathname === '/api/meals/meal-0',
    (route) => route.fulfill({ status: 200, json: { data: mealDetail(false) } }).catch(() => undefined),
  );
  await context.route(
    (url) => url.hostname === 'localhost' && url.pathname === '/api/meals/participants',
    async (route) => {
      await wait(DELAY_MS);
      await route.fulfill({ status: 200, json: {} }).catch(() => undefined);
    },
  );

  const button = 'button.bg-green-600';
  const samples: number[] = [];
  const pressures: number[] = [];
  for (let index = 0; index < SAMPLES; index += 1) {
    await page.goto('/meals/meal-0');
    await page.waitForFunction(
      (selector) =>
        [...document.querySelectorAll(selector)].some((element) => element.getClientRects().length > 0),
      button,
      { timeout: 10000 },
    );
    await page.waitForLoadState('networkidle');
    await markVisible(page, button, 'accept-button');
    const { value, pressure } = await withCpuPressure(() =>
      measureFeedback(page, () => tapAt(page, '[data-probe="accept-button"]'), '.ring-green-400'),
    );
    samples.push(value);
    pressures.push(pressure ?? -1);
  }
  console.log(
    `action ${JSON.stringify({
      action: 'accept-meal',
      p50: percentile(samples, 0.5),
      p95: percentile(samples, 0.95),
      samples: samples.map((sample) => Math.round(sample)),
      pressure: pressures,
    })}`,
  );
  expect.soft(percentile(samples, 0.95), 'feedback').toBeLessThan(FEEDBACK_BUDGET_MS);
});

test('notification read feedback stays within the budget', async ({ context, page }) => {
  test.setTimeout(600000);
  await pagedBackend(context, FIXTURE_USER);
  await signIn(context);
  await context.route(
    (url) => url.hostname === 'localhost' && url.pathname === '/api/notifications',
    async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({ status: 200, json: notificationsBody() }).catch(() => undefined);
        return;
      }
      await wait(DELAY_MS);
      await route.fulfill({ status: 200, json: {} }).catch(() => undefined);
    },
  );

  const item = 'li[aria-label]';
  await page.goto('/notifications');
  await page.locator(item).first().waitFor();
  await page.locator(item).first().evaluate((element) => element.setAttribute('data-probe', 'warmup-read'));
  await tapAt(page, '[data-probe="warmup-read"] span.truncate');
  const samples: number[] = [];
  const pressures: number[] = [];
  let bellAfterRead = '';
  for (let index = 0; index < SAMPLES; index += 1) {
    await page.goto('/notifications');
    await page.locator(item).first().waitFor();
    await page.waitForLoadState('networkidle');
    await page.locator(item).first().evaluate((element) => element.setAttribute('data-probe', 'read-target'));
    const { value, pressure } = await withCpuPressure(() =>
      measureGone(page, '[data-probe="read-target"] span[aria-label="Não lida"]', () =>
        tapAt(page, '[data-probe="read-target"] span.truncate'),
      ),
    );
    samples.push(value);
    pressures.push(pressure ?? -1);
    if (index === 0) {
      bellAfterRead = (await page.locator('a[aria-label^="Notificações"]').getAttribute('aria-label')) ?? '';
    }
  }
  console.log(
    `action ${JSON.stringify({
      action: 'read-notification',
      p50: percentile(samples, 0.5),
      p95: percentile(samples, 0.95),
      samples: samples.map((sample) => Math.round(sample)),
      pressure: pressures,
      bellAfterRead,
    })}`,
  );
  expect.soft(percentile(samples, 0.95), 'feedback').toBeLessThan(FEEDBACK_BUDGET_MS);
});

test('notification delete feedback stays within the budget', async ({ context, page }) => {
  test.setTimeout(600000);
  await pagedBackend(context, FIXTURE_USER);
  await signIn(context);
  await context.route(
    (url) => url.hostname === 'localhost' && url.pathname === '/api/notifications',
    async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({ status: 200, json: notificationsBody() }).catch(() => undefined);
        return;
      }
      await wait(DELAY_MS);
      await route.fulfill({ status: 200, json: {} }).catch(() => undefined);
    },
  );

  const item = 'li[aria-label]';
  await page.goto('/notifications');
  await page.locator(item).first().waitFor();
  await page.locator(item).first().evaluate((element) => element.setAttribute('data-probe', 'warmup-delete-item'));
  await tapAt(page, '[data-probe="warmup-delete-item"] button[aria-label="Ações da notificação"]');
  await page.locator('[role="menuitem"]').first().waitFor();
  await markByText(page, 'menuitem', 'Apagar notificação', 'warmup-delete');
  await tapAt(page, '[data-probe="warmup-delete"]');
  const samples: number[] = [];
  const pressures: number[] = [];
  for (let index = 0; index < SAMPLES; index += 1) {
    await page.goto('/notifications');
    await page.locator(item).first().waitFor();
    await page.waitForLoadState('networkidle');
    await page.locator(item).first().evaluate((element) => element.setAttribute('data-probe', 'delete-target'));
    await tapAt(page, '[data-probe="delete-target"] button[aria-label="Ações da notificação"]');
    await page.locator('[role="menuitem"]').first().waitFor();
    await markByText(page, 'menuitem', 'Apagar notificação', 'delete-item');
    const { value, pressure } = await withCpuPressure(() =>
      measureGone(page, '[data-probe="delete-target"]', () => tapAt(page, '[data-probe="delete-item"]')),
    );
    samples.push(value);
    pressures.push(pressure ?? -1);
  }
  console.log(
    `action ${JSON.stringify({
      action: 'delete-notification',
      p50: percentile(samples, 0.5),
      p95: percentile(samples, 0.95),
      samples: samples.map((sample) => Math.round(sample)),
      pressure: pressures,
    })}`,
  );
  expect.soft(percentile(samples, 0.95), 'feedback').toBeLessThan(FEEDBACK_BUDGET_MS);
});

test('like failure is recorded and wants one retry warning', async ({ context, page }) => {
  test.setTimeout(120000);
  await pagedBackend(context, FIXTURE_USER);
  await signIn(context);
  await context.route(
    (url) => url.hostname === 'localhost' && url.pathname === '/api/lists/list-1/like',
    async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({ status: 500, json: { error: 'falha simulada' } }).catch(() => undefined);
        return;
      }
      await route.fulfill({ status: 200, json: { count: 12, liked: false } }).catch(() => undefined);
    },
  );
  const consoleErrors = captureConsoleErrors(page);
  await page.goto('/lists/list-1');
  const button = 'button[title="Gosto nesta lista"]';
  await page.locator(button).waitFor();
  await page.waitForLoadState('networkidle');
  resetInp(page);
  await tapAt(page, button);
  await page.waitForTimeout(500);
  const inp = await collectInp(page);
  console.log(
    `failure ${JSON.stringify({
      action: 'like',
      toasts: await page.locator('.Toastify__toast').count(),
      retryWarnings: await retryWarnings(page),
      consoleErrors: consoleErrors.filter((text) => text.includes('like')),
      titleAfter: await page.locator(button).getAttribute('title'),
      inp,
    })}`,
  );
  expect.soft(await retryWarnings(page), 'retry warnings').toBe(1);
  expect.soft(inp, 'INP').toBeLessThanOrEqual(INP_BUDGET_MS);
});

test('add-to-list failure is recorded and wants one retry warning', async ({ context, page }) => {
  test.setTimeout(120000);
  await pagedBackend(context, FIXTURE_USER);
  await signIn(context);
  await context.route(
    (url) => url.hostname === '127.0.0.1' && url.pathname.startsWith('/rest/v1/lists'),
    (route) => route.fulfill({ status: 200, json: [{ id: 'list-0', name: 'List 0' }] }).catch(() => undefined),
  );
  await context.route(
    (url) => url.hostname === 'localhost' && url.pathname === '/api/lists/list-0/restaurants',
    async (route) => {
      if (route.request().method() !== 'POST') {
        await route.fulfill({ status: 200, json: {} }).catch(() => undefined);
        return;
      }
      await route.fulfill({ status: 500, json: { error: 'falha simulada' } }).catch(() => undefined);
    },
  );
  await page.goto('/restaurants/restaurant-0');
  const moreButton = 'button[aria-label="Mais ações"]';
  const addButton = 'button[aria-haspopup="menu"]:not([aria-label])';
  await page.locator(moreButton).waitFor();
  await page.waitForLoadState('networkidle');
  await tapAt(page, moreButton);
  await page.waitForFunction(
    (selector) =>
      [...document.querySelectorAll(selector)].some((element) => element.getClientRects().length > 0),
    addButton,
    { timeout: 10000 },
  );
  await markVisible(page, addButton, 'add-button');
  await tapAt(page, '[data-probe="add-button"]');
  await page.locator('[role="menuitem"]').first().waitFor();
  await markByText(page, 'menuitem', 'List 0', 'add-item');
  resetInp(page);
  await tapAt(page, '[data-probe="add-item"]');
  await page.locator('.Toastify__toast--error').first().waitFor({ timeout: 5000 });
  const inp = await collectInp(page);
  console.log(
    `failure ${JSON.stringify({
      action: 'add-to-list',
      toastText: await page.locator('.Toastify__toast--error').first().textContent(),
      retryWarnings: await retryWarnings(page),
      inp,
    })}`,
  );
  expect.soft(await retryWarnings(page), 'retry warnings').toBe(1);
  expect.soft(inp, 'INP').toBeLessThanOrEqual(INP_BUDGET_MS);
});

test('meal acceptance failure is recorded and wants one retry warning', async ({ context, page }) => {
  test.setTimeout(120000);
  await pagedBackend(context, FIXTURE_USER);
  await signIn(context);
  await context.route(
    (url) => url.hostname === 'localhost' && url.pathname === '/api/meals/meal-0',
    (route) => route.fulfill({ status: 200, json: { data: mealDetail(false) } }).catch(() => undefined),
  );
  await context.route(
    (url) => url.hostname === 'localhost' && url.pathname === '/api/meals/participants',
    (route) => route.fulfill({ status: 500, json: { error: 'falha simulada' } }).catch(() => undefined),
  );
  await page.goto('/meals/meal-0');
  const button = 'button.bg-green-600';
  await page.waitForFunction(
    (selector) =>
      [...document.querySelectorAll(selector)].some((element) => element.getClientRects().length > 0),
    button,
    { timeout: 10000 },
  );
  await page.waitForLoadState('networkidle');
  await markVisible(page, button, 'accept-button');
  resetInp(page);
  await tapAt(page, '[data-probe="accept-button"]');
  await page.locator('.Toastify__toast--error').first().waitFor({ timeout: 5000 });
  const inp = await collectInp(page);
  console.log(
    `failure ${JSON.stringify({
      action: 'accept-meal',
      toastText: await page.locator('.Toastify__toast--error').first().textContent(),
      retryWarnings: await retryWarnings(page),
      inp,
    })}`,
  );
  expect.soft(await retryWarnings(page), 'retry warnings').toBe(1);
  expect.soft(inp, 'INP').toBeLessThanOrEqual(INP_BUDGET_MS);
});

test('notification read failure is recorded and wants one retry warning', async ({ context, page }) => {
  test.setTimeout(120000);
  await pagedBackend(context, FIXTURE_USER);
  await signIn(context);
  await context.route(
    (url) => url.hostname === 'localhost' && url.pathname === '/api/notifications',
    async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({ status: 200, json: notificationsBody() }).catch(() => undefined);
        return;
      }
      await route.fulfill({ status: 500, json: { error: 'falha simulada' } }).catch(() => undefined);
    },
  );
  const consoleErrors = captureConsoleErrors(page);
  await page.goto('/notifications');
  const item = 'li[aria-label]';
  await page.locator(item).first().waitFor();
  await page.waitForLoadState('networkidle');
  await page.locator(item).first().evaluate((element) => element.setAttribute('data-probe', 'read-target'));
  resetInp(page);
  await tapAt(page, '[data-probe="read-target"] span.truncate');
  await page.waitForTimeout(500);
  const inp = await collectInp(page);
  console.log(
    `failure ${JSON.stringify({
      action: 'read-notification',
      retryWarnings: await retryWarnings(page),
      consoleErrors: consoleErrors.filter((text) => text.includes('marking notification')),
      unreadDotRemains: await page.locator('[data-probe="read-target"] span[aria-label="Não lida"]').count(),
      inp,
    })}`,
  );
  expect.soft(await retryWarnings(page), 'retry warnings').toBe(1);
  expect.soft(inp, 'INP').toBeLessThanOrEqual(INP_BUDGET_MS);
});

test('notification delete failure is recorded and wants one retry warning', async ({ context, page }) => {
  test.setTimeout(120000);
  await pagedBackend(context, FIXTURE_USER);
  await signIn(context);
  await context.route(
    (url) => url.hostname === 'localhost' && url.pathname === '/api/notifications',
    async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({ status: 200, json: notificationsBody() }).catch(() => undefined);
        return;
      }
      await route.fulfill({ status: 500, json: { error: 'falha simulada' } }).catch(() => undefined);
    },
  );
  const consoleErrors = captureConsoleErrors(page);
  await page.goto('/notifications');
  const item = 'li[aria-label]';
  await page.locator(item).first().waitFor();
  await page.waitForLoadState('networkidle');
  await page.locator(item).first().evaluate((element) => element.setAttribute('data-probe', 'delete-target'));
  await tapAt(page, '[data-probe="delete-target"] button[aria-label="Ações da notificação"]');
  await page.locator('[role="menuitem"]').first().waitFor();
  await markByText(page, 'menuitem', 'Apagar notificação', 'delete-item');
  resetInp(page);
  await tapAt(page, '[data-probe="delete-item"]');
  await page.waitForTimeout(500);
  const inp = await collectInp(page);
  console.log(
    `failure ${JSON.stringify({
      action: 'delete-notification',
      retryWarnings: await retryWarnings(page),
      consoleErrors: consoleErrors.filter((text) => text.includes('deleting notification')),
      itemRemains: await page.locator('[data-probe="delete-target"]').count(),
      inp,
    })}`,
  );
  expect.soft(await retryWarnings(page), 'retry warnings').toBe(1);
  expect.soft(inp, 'INP').toBeLessThanOrEqual(INP_BUDGET_MS);
});