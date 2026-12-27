import { expect, test, type Page } from '@playwright/test';
import { mockBackend } from './interaction';

const tab = (page: Page, href: string) => page.locator(`.bottom-tab-bar a[href="${href}"]`);
const scrollTop = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

async function plantMarker(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { documentMarker?: string }).documentMarker = 'kept';
  });
}

async function expectSameDocument(page: Page) {
  expect(await page.evaluate(() => (window as unknown as { documentMarker?: string }).documentMarker)).toBe('kept');
}

function recordDocumentRequests(page: Page): string[] {
  const documents: string[] = [];
  page.on('request', (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) documents.push(request.url());
  });
  return documents;
}

async function scrollToMiddle(page: Page) {
  await expect(page.locator('a[href^="/restaurants/restaurant-"]').first()).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(400);
}

test.beforeEach(async ({ context }) => {
  await mockBackend(context);
});

test('the document survives a walk through every visible tab', async ({ page }) => {
  await page.goto('/');
  await plantMarker(page);
  const documents = recordDocumentRequests(page);
  for (const href of ['/restaurants', '/map', '/lists', '/']) {
    await tab(page, href).tap();
    await page.waitForURL((url) => url.pathname === href);
    await expectSameDocument(page);
  }
  expect(documents).toEqual([]);
});

test('the map popup opens a restaurant in the same document', async ({ page }) => {
  await page.goto('/map');
  await plantMarker(page);
  const documents = recordDocumentRequests(page);
  await page.locator('button[data-item]').first().tap();
  const link = page.locator('.leaflet-popup a.popup-cta');
  await expect(link).toHaveAttribute('href', /^\/restaurants\/restaurant-/);
  await link.click();
  await page.waitForURL(/\/restaurants\/restaurant-/);
  await expectSameDocument(page);
  expect(documents).toEqual([]);
});

test('tapping the current tab scrolls to the top and keeps the filters', async ({ page }) => {
  await page.goto('/restaurants?rating_min=3');
  await scrollToMiddle(page);
  await plantMarker(page);
  const documents = recordDocumentRequests(page);
  const before = page.url();
  await tab(page, '/restaurants').tap();
  await expect.poll(() => scrollTop(page)).toBe(0);
  expect(page.url()).toBe(before);
  await expectSameDocument(page);
  expect(documents).toEqual([]);
});

for (const { reducedMotion, animated } of [
  { reducedMotion: 'reduce', animated: false },
  { reducedMotion: 'no-preference', animated: true },
] as const) {
  test(`scrolling to the top with motion ${reducedMotion} is ${animated ? 'animated' : 'immediate'}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto('/restaurants');
    await scrollToMiddle(page);
    await page.evaluate(() => {
      const target = window as unknown as { scrollStops: number[] };
      target.scrollStops = [];
      window.addEventListener(
        'click',
        () => {
          const start = window.scrollY;
          window.addEventListener('scroll', () => {
            if (window.scrollY > 0 && window.scrollY < start) target.scrollStops.push(window.scrollY);
          });
        },
        { capture: true, once: true },
      );
    });
    await tab(page, '/restaurants').tap();
    await expect.poll(() => scrollTop(page)).toBe(0);
    const stops = await page.evaluate(() => (window as unknown as { scrollStops: number[] }).scrollStops);
    expect(stops.length > 0).toBe(animated);
  });
}

test('the restaurants tab opens the list from a restaurant page', async ({ page }) => {
  await page.goto('/restaurants/restaurant-0');
  await plantMarker(page);
  await tab(page, '/restaurants').tap();
  await page.waitForURL((url) => url.pathname === '/restaurants');
  await expectSameDocument(page);
});

test('a modified click opens the tab in a new browser tab', async ({ context, page }) => {
  await page.goto('/');
  const opened = context.waitForEvent('page');
  await tab(page, '/lists').click({ modifiers: ['ControlOrMeta'] });
  const other = await opened;
  await other.waitForURL('**/lists');
  expect(new URL(page.url()).pathname).toBe('/');
});
