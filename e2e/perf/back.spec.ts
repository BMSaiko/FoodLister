import { expect, test, type Page } from '@playwright/test';
import { RESTAURANT_PAGES, pagedBackend, type Backend } from './backend';
import {
  FIXTURE_USER,
  INP_BUDGET_MS,
  collectGarbage,
  collectInp,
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
const SAMPLES = 10;
const CONTENT_BUDGET_MS = 100;
const DRIFT_BUDGET_PX = 4;
const LOST = Number.POSITIVE_INFINITY;

const RESTAURANT_CARD = 'a[href^="/restaurants/restaurant-"]';

const ORIGINS = [
  { path: '/restaurants', card: RESTAURANT_CARD, pages: RESTAURANT_PAGES, depth: 5 / 6 },
  { path: '/lists', card: 'a[href^="/lists/list-"]', pages: 1, depth: 0.6 },
  { path: '/lists/list-1', card: RESTAURANT_CARD, pages: 1, depth: 0.6 },
  { path: '/feed', card: RESTAURANT_CARD, pages: 2, depth: 0.75 },
  { path: '/meals', card: 'a[href^="/meals/meal-"]', pages: 1, depth: 0.6 },
  { path: `/users/${FIXTURE_USER.code}?tab=restaurants`, card: RESTAURANT_CARD, pages: 1, depth: 0.6 },
];

type Origin = (typeof ORIGINS)[number];

interface Target {
  pathname: string;
  selector: string;
  text?: string;
  anchor?: string;
}

interface Recording {
  contentMs: number;
  busyFrames: number;
  anchorTop: number | null;
  visible: string[];
}

interface Landing {
  href: string;
  top: number | null;
  visible: string[];
}

interface CardProbe {
  inView(selector: string): HTMLElement[];
  find(href: string): HTMLElement | undefined;
  landing?: Landing;
}

type ProbedWindow = Window & { cards: CardProbe };

function installCardProbe(page: Page) {
  return page.addInitScript(() => {
    const heightOf = (element: Element) => element.getBoundingClientRect().height;
    const find = (href: string) =>
      [...document.querySelectorAll<HTMLElement>(`a[href="${href}"]`)]
        .filter((element) => heightOf(element) > 0)
        .sort((first, second) => heightOf(second) - heightOf(first))[0];
    const inView = (selector: string) => {
      const hrefs = [...document.querySelectorAll(selector)].map((element) => element.getAttribute('href') ?? '');
      return [...new Set(hrefs)]
        .map(find)
        .filter((element) => {
          const box = element?.getBoundingClientRect();
          return box !== undefined && box.bottom > 0 && box.top < window.innerHeight;
        });
    };
    Object.assign(window, { cards: { inView, find } });
  });
}

const scrollToCards = (page: Page, card: string) =>
  page.evaluate(async (selector) => {
    const { cards } = window as unknown as ProbedWindow;
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const isCentred = (element: HTMLElement) => {
      const { top, bottom, height } = element.getBoundingClientRect();
      return height > 100 && top < window.innerHeight / 2 && bottom > window.innerHeight / 2;
    };
    const lowest = () => document.documentElement.scrollHeight - window.innerHeight - 1;
    while (!cards.inView(selector).some(isCentred) && window.scrollY < lowest()) {
      window.scrollBy(0, 200);
      await nextFrame();
      await nextFrame();
    }
  }, card);

const markAnchor = (page: Page, card: string) =>
  page.evaluate(async (selector) => {
    const { cards } = window as unknown as ProbedWindow;
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const layout = () =>
      [window.scrollY, document.documentElement.scrollHeight, ...cards.inView(selector).map((element) => element.getBoundingClientRect().top)].join();
    let previous = layout();
    let steadySince = performance.now();
    while (performance.now() - steadySince < 400) {
      await nextFrame();
      const current = layout();
      if (current !== previous) steadySince = performance.now();
      previous = current;
    }
    const middle = window.innerHeight / 2;
    const centre = (element: Element) => {
      const box = element.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    };
    const reachable = cards.inView(selector).filter((element) => {
      const { x, y } = centre(element);
      return document.elementFromPoint(x, y)?.closest('a, button') === element;
    });
    const distance = (element: Element) => Math.abs(centre(element).y - middle);
    const anchor = reachable.sort((first, second) => distance(first) - distance(second))[0];
    document.querySelector('[data-probe="anchor"]')?.removeAttribute('data-probe');
    anchor?.setAttribute('data-probe', 'anchor');
    return anchor !== undefined;
  }, card);

async function openAnchor(page: Page, card: string): Promise<Landing> {
  const point = await restingPoint(page, '[data-probe="anchor"]');
  await page.evaluate((selector) => {
    const { cards } = window as unknown as ProbedWindow;
    cards.landing = undefined;
    window.addEventListener(
      'touchstart',
      (event) => {
        const href = (event.target as Element).closest(selector)?.getAttribute('href') ?? '';
        cards.landing = {
          href,
          top: cards.find(href)?.getBoundingClientRect().top ?? null,
          visible: cards.inView(selector).map((element) => element.getAttribute('href') ?? ''),
        };
      },
      { capture: true, once: true, passive: true },
    );
  }, card);
  await tapWithFinger(page, point);
  const landing = await page.evaluate(() => (window as unknown as ProbedWindow).cards.landing);
  if (!landing?.href) throw new Error('the tap did not land on a card');
  await page.waitForURL((url) => url.pathname === landing.href.split('?')[0]);
  await page.locator('h1').first().waitFor();
  return landing;
}

function traverse(page: Page, direction: 'back' | 'forward', target: Target): Promise<Recording> {
  return page.evaluate(
    ({ direction, target }) =>
      new Promise<Recording>((resolve) => {
        const busySignals = '.animate-pulse, .animate-spin, [aria-busy="true"]';
        const { cards } = window as unknown as ProbedWindow;
        const isShown = (element: Element) => element.getClientRects().length > 0;
        const startedAt = performance.now();
        let contentMs = Number.POSITIVE_INFINITY;
        let busyFrames = 0;
        let settledTop: number | null = null;
        let settledSince = startedAt;

        const finish = () =>
          resolve({
            contentMs,
            busyFrames,
            anchorTop: settledTop,
            visible: cards.inView(target.selector).map((element) => element.getAttribute('href') ?? ''),
          });

        const frame = () => {
          const now = performance.now();
          const arrived = window.location.pathname === target.pathname;
          const matches = [...document.querySelectorAll(target.selector)].filter(isShown);
          const found = arrived && matches.some((node) => !target.text || node.textContent === target.text);
          if (arrived && [...document.querySelectorAll(busySignals)].some(isShown)) busyFrames += 1;
          if (found && !Number.isFinite(contentMs)) {
            requestAnimationFrame(() => {
              contentMs = performance.now() - startedAt;
            });
          }
          const top = target.anchor
            ? (cards.find(target.anchor)?.getBoundingClientRect().top ?? null)
            : null;
          if (!found || top !== settledTop) {
            settledTop = top;
            settledSince = now;
          }
          if ((found && now - settledSince > 600) || now - startedAt > 10000) return finish();
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
        window.history[direction]();
      }),
    { direction, target },
  );
}

async function scrollToAnchor(page: Page, backend: Backend, origin: Origin): Promise<void> {
  await page.locator(origin.card).first().waitFor();
  await page.waitForLoadState('networkidle');
  if (origin.pages > 1) {
    const api = origin.path === '/feed' ? '/api/feed' : '/api/restaurants';
    await expect(async () => {
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const last = backend.requests.some(
        (request) => request.startsWith(`${api}?`) && new URLSearchParams(request.split('?')[1]).get('page') === String(origin.pages),
      );
      expect(last).toBe(true);
    }).toPass({ intervals: [150], timeout: 20000 });
    await page.waitForLoadState('networkidle');
  }
  await expect(async () => {
    await page.evaluate((depth) => window.scrollTo(0, document.documentElement.scrollHeight * depth), origin.depth);
    expect(await markAnchor(page, origin.card)).toBe(true);
  }).toPass({ timeout: 10000 });
}

const summary = (samples: number[]) =>
  samples.some((sample) => !Number.isFinite(sample)) ? 'lost' : String(percentile(samples, 0.95));

test.beforeEach(async ({ page }) => {
  await installCardProbe(page);
  await watchInp(page);
  await throttleCpu(page);
});

for (const origin of ORIGINS) {
  test(`going back to ${origin.path} is instant and keeps its place`, async ({ context, page }) => {
    test.setTimeout(900000);
    const backend = await pagedBackend(context, FIXTURE_USER);
    await signIn(context);
    const pathname = origin.path.split('?')[0];
    const content: number[] = [];
    const forward: number[] = [];
    const drift: number[] = [];
    const requests: number[] = [];
    const readings: string[] = [];
    let busyFrames = 0;
    let reordered = 0;

    for (let index = 0; index < SAMPLES; index += 1) {
      backend.setDelay(0);
      backend.requests.length = 0;
      await page.goto(origin.path);
      await scrollToAnchor(page, backend, origin);
      const before = await openAnchor(page, origin.card);
      await page.waitForLoadState('networkidle');
      await page.waitForURL((url) => url.pathname === before.href.split('?')[0]);
      await page.waitForLoadState('networkidle');
      if (before.href.startsWith('/restaurants/')) await expect(page.locator('h1').first()).toHaveText(/^Restaurant \d+$/);
      const title = await page.locator('h1').first().textContent();

      await collectGarbage(page);
      backend.setDelay(DELAY_MS);
      const seen = backend.requests.length;
      const { value: back, pressure } = await withCpuPressure(() =>
        traverse(page, 'back', { pathname, selector: origin.card, anchor: before.href }),
      );
      requests.push(backend.requests.length - seen);
      content.push(back.contentMs);
      busyFrames += back.busyFrames;
      drift.push(back.anchorTop === null || before.top === null ? LOST : Math.abs(back.anchorTop - before.top));
      if (back.visible.join() !== before.visible.join()) reordered += 1;

      const ahead = await traverse(page, 'forward', { pathname: before.href.split('?')[0], selector: 'h1', text: title ?? '' });
      forward.push(ahead.contentMs);
      readings.push(`${Math.round(back.contentMs)}/${Math.round(ahead.contentMs)}@${pressure ?? '-'}%`);
    }

    console.log(`samples ${origin.path} ${readings.join(' ')}`);
    console.log(
      `back ${JSON.stringify({
        path: origin.path,
        p50: percentile(content, 0.5),
        p95: percentile(content, 0.95),
        forwardP95: percentile(forward, 0.95),
        drift: summary(drift),
        requests: Math.max(...requests),
        busyFrames,
        reordered,
      })}`,
    );
    expect.soft(percentile(content, 0.95), 'content').toBeLessThan(CONTENT_BUDGET_MS);
    expect.soft(percentile(forward, 0.95), 'forward').toBeLessThan(CONTENT_BUDGET_MS);
    expect.soft(Math.max(...drift), 'drift').toBeLessThanOrEqual(DRIFT_BUDGET_PX);
    expect.soft(Math.max(...requests), 'requests').toBe(0);
    expect.soft(busyFrames, 'loading frames').toBe(0);
    expect.soft(reordered, 'order').toBe(0);
  });
}

test('back and filter journey stays within the INP budget', async ({ context, page }) => {
  const backend = await pagedBackend(context, FIXTURE_USER);
  await signIn(context);
  await page.goto('/restaurants');
  await page.locator(RESTAURANT_CARD).first().waitFor();
  await page.waitForLoadState('networkidle');
  const steps: Record<string, number> = {};
  const measure = async (name: string, action: () => Promise<void>) => {
    resetInp(page);
    await action();
    await page.waitForLoadState('networkidle');
    steps[name] = await collectInp(page);
  };
  const openDetail = async () => {
    expect(await markAnchor(page, RESTAURANT_CARD)).toBe(true);
    await openAnchor(page, RESTAURANT_CARD);
  };
  const goBack = async () => {
    await page.goBack();
    await page.locator(RESTAURANT_CARD).first().waitFor();
  };

  await scrollToCards(page, RESTAURANT_CARD);
  await measure('detail', openDetail);
  await goBack();
  const seen = backend.requests.length;
  const tapButton = async (name: string, probe: string) => {
    const button = page.locator('main button', { hasText: name }).first();
    await button.evaluate((element, value) => element.setAttribute('data-probe', value), probe);
    await tapWithFinger(page, await restingPoint(page, `[data-probe="${probe}"]`));
  };
  await measure('open filters', () => tapButton('Filtros Avançados', 'toggle'));
  await measure('filter', () => tapButton('4', 'rating'));
  await scrollToCards(page, RESTAURANT_CARD);
  await measure('second detail', openDetail);
  await goBack();
  console.log(`journey ${JSON.stringify({ steps, requests: backend.requests.length - seen })}`);
  for (const [name, inp] of Object.entries(steps)) {
    expect.soft(inp, `${name} was recorded`).toBeGreaterThan(0);
    expect.soft(inp, name).toBeLessThanOrEqual(INP_BUDGET_MS);
  }
});
