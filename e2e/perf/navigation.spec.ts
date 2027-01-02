import { expect, test, type Page } from '@playwright/test';
import {
  FEEDBACK_BUDGET_MS,
  INP_BUDGET_MS,
  collectInp,
  delayRsc,
  measureFeedback,
  mockBackend,
  percentile,
  resetInp,
  restingPoint,
  tapWithFinger,
  throttleCpu,
  watchInp,
  withCpuPressure,
} from './interaction';

test.use({ serviceWorkers: 'allow' });

const RSC_DELAY_MS = 1500;
const SAMPLES = 10;
const TABS = [
  { name: 'Home', href: '/', from: '/lists' },
  { name: 'Restaurantes', href: '/restaurants', from: '/' },
  { name: 'Mapa', href: '/map', from: '/' },
  { name: 'Listas', href: '/lists', from: '/' },
];

const tab = (page: Page, href: string) => page.locator(`.bottom-tab-bar a[href="${href}"]`);
async function tapTab(page: Page, href: string) {
  const point = await restingPoint(page, `.bottom-tab-bar a[href="${href}"]`);
  await tapWithFinger(page, point);
}

const marked = (href: string) => `.bottom-tab-bar a[href="${href}"].active`;

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await expect(tab(page, path)).toBeVisible();
}

async function sample(page: Page, from: string, href: string) {
  await open(page, from);
  return withCpuPressure(() => measureFeedback(page, () => tapTab(page, href), marked(href)));
}

test.beforeEach(async ({ context, page }) => {
  await mockBackend(context);
  await watchInp(page);
  await throttleCpu(page);
});

test('tapped tab is marked within the feedback budget', async ({ context, page }) => {
  await delayRsc(context, RSC_DELAY_MS);
  const rows: Record<string, { p50: number; p95: number }> = {};
  for (const { name, href, from } of TABS) {
    const samples: number[] = [];
    const readings: string[] = [];
    for (let index = 0; index < SAMPLES; index += 1) {
      const { value, pressure } = await sample(page, from, href);
      samples.push(value);
      readings.push(`${Math.round(value)}@${pressure ?? '-'}%`);
    }
    console.log(`samples ${name} ${readings.join(' ')}`);
    rows[name] = { p50: percentile(samples, 0.5), p95: percentile(samples, 0.95) };
  }
  console.log(`feedback ${JSON.stringify(rows)}`);
  for (const [name, row] of Object.entries(rows)) {
    expect.soft(row.p95, name).toBeLessThan(FEEDBACK_BUDGET_MS);
  }
});

test('tab journey stays within the INP budget', async ({ page }) => {
  await open(page, '/');
  const steps: { href: string; inp: number; pressure: number | null }[] = [];
  for (const href of ['/restaurants', '/map', '/lists', '/restaurants', '/restaurants']) {
    resetInp(page);
    const { value: inp, pressure } = await withCpuPressure(async () => {
      await tapTab(page, href);
      await expect(page.locator(marked(href))).toBeVisible();
      await page.waitForLoadState('networkidle');
      return collectInp(page);
    });
    steps.push({ href, inp, pressure });
  }
  console.log(`inp ${JSON.stringify(steps)}`);
  for (const { href, inp } of steps) {
    expect.soft(inp, `${href} was recorded`).toBeGreaterThan(0);
    expect.soft(inp, href).toBeLessThanOrEqual(INP_BUDGET_MS);
  }
});

test('the measurement detects a slow handler', async ({ page }) => {
  await open(page, '/');
  await page.evaluate(() => {
    window.addEventListener(
      'pointerdown',
      () => {
        const until = performance.now() + 300;
        while (performance.now() < until);
      },
      { capture: true },
    );
  });
  const feedback = await measureFeedback(page, () => tapTab(page, '/map'), marked('/map'));
  const inp = await collectInp(page);
  expect(feedback).toBeGreaterThanOrEqual(300);
  expect(inp).toBeGreaterThan(INP_BUDGET_MS);
});
