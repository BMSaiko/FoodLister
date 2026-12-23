import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { delayRsc, mockBackend, restingPoint } from './interaction';

const RSC_DELAY_MS = 1500;
const tab = (href: string) => `.bottom-tab-bar a[href="${href}"]`;

function touch(session: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) {
  return session.send('Input.dispatchTouchEvent', { type, touchPoints: points });
}

async function pressTab(page: Page, href: string) {
  const session = await page.context().newCDPSession(page);
  const point = await restingPoint(page, tab(href));
  await touch(session, 'touchStart', [point]);
  await expect(page.locator(`${tab(href)}.active`)).toBeVisible({ timeout: 1000 });
  await expect(page.locator('.bottom-tab-bar a.active')).toHaveCount(1);
  return { session, point };
}

test.beforeEach(async ({ context, page }) => {
  await mockBackend(context);
  await delayRsc(context, RSC_DELAY_MS);
  await page.goto('/');
  await page.waitForLoadState('networkidle');
});

test('a tab is marked while the finger is still down and unmarked when it slides away', async ({ page }) => {
  const { session, point } = await pressTab(page, '/map');
  expect(new URL(page.url()).pathname).toBe('/');
  await touch(session, 'touchMove', [{ x: point.x, y: point.y - 300 }]);
  await touch(session, 'touchEnd', []);
  await expect(page.locator(`${tab('/')}.active`)).toBeVisible({ timeout: 1000 });
  await expect(page.locator(`${tab('/map')}.active`)).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe('/');
});

test('the mark never flickers between the press and the new route', async ({ page }) => {
  await page.evaluate((selector) => {
    const target = window as unknown as { marks: boolean[] };
    target.marks = [];
    const link = document.querySelector(selector)!;
    new MutationObserver(() => target.marks.push(link.classList.contains('active'))).observe(link, {
      attributes: true,
      attributeFilter: ['class'],
    });
  }, tab('/map'));
  const { session } = await pressTab(page, '/map');
  await touch(session, 'touchEnd', []);
  await page.waitForURL('**/map');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { marks: boolean[] }).marks)).toEqual([true]);
});
