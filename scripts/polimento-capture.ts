import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const BASE = process.env.CAPTURE_BASE ?? 'http://localhost:3000';
const OUT = path.join(process.cwd(), 'proofs', process.env.CAPTURE_OUT ?? 'polimento-antes');

const BRUNO = { email: 'bruno.polimento@test.local', password: 'Polimento123', id: 'eaf57509-76d8-4baf-9142-e8249b2f6e77' };
const CHEF = { email: 'chef.polimento@test.local', password: 'Polimento123', id: '8111fb7f-e96b-4bea-b649-32a8e689355c' };

const RESTAURANT = '11111111-1111-1111-1111-111111111111';

const VIEWPORTS: Record<string, { width: number; height: number }> = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

type Entry = {
  viewport: string;
  page: string;
  route?: string;
  auth?: string;
  status: string;
  overflow?: { scrollWidth: number; clientWidth: number };
  notes: string[];
};

async function blockReleaseNotes(context: BrowserContext) {
  await context.route('**/rest/v1/release_notes*', (route) => route.fulfill({ status: 406, json: {} }));
}

async function login(page: Page, user: { email: string; password: string }) {
  await page.goto(`${BASE}/auth/signin`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.fill('#email', user.email);
  await page.fill('#password', user.password);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForTimeout(3000);
}

async function shoot(
  browser: Browser,
  viewport: string,
  name: string,
  route: string,
  opts: { auth?: 'bruno' | 'chef'; blockReleases?: boolean; act?: (page: Page) => Promise<string[]> },
): Promise<Entry> {
  const context = await browser.newContext({ viewport: VIEWPORTS[viewport] });
  const entry: Entry = { viewport, page: name, route, auth: opts.auth, status: 'ok', notes: [] };
  const page = await context.newPage();
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !/Failed to load resource|net::ERR_|Failed to fetch|fetch failed/i.test(msg.text())) {
      consoleErrors.push(`console-error: ${msg.text()}`);
    }
  });
  try {
    if (opts.blockReleases !== false) await blockReleaseNotes(context);
    if (opts.auth) {
      const user = opts.auth === 'bruno' ? BRUNO : CHEF;
      await login(page, user);
    }
    await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2500);
    if (opts.act) entry.notes.push(...(await opts.act(page)));
    const overflow = await page.evaluate(() => {
      const d = document.documentElement;
      return { scrollWidth: d.scrollWidth, clientWidth: d.clientWidth };
    });
    entry.overflow = overflow;
    if (overflow.scrollWidth > overflow.clientWidth) entry.notes.push(`doc-overflow: ${overflow.scrollWidth}>${overflow.clientWidth}`);
    entry.notes.push(...consoleErrors);
    await page.screenshot({ path: path.join(OUT, viewport, `${name}.png`), fullPage: false });
    if (entry.notes.length) entry.status = 'ok-with-notes';
  } catch (err) {
    entry.status = 'error';
    entry.notes.push(String(err));
  } finally {
    await context.close();
  }
  return entry;
}

async function main() {
  mkdirSync(path.join(OUT, 'desktop'), { recursive: true });
  mkdirSync(path.join(OUT, 'mobile'), { recursive: true });
  const browser = await chromium.launch();
  const summary: Entry[] = [];

  const guestPages: { name: string; route: string }[] = [
    { name: 'home', route: '/' },
    { name: 'restaurants', route: '/restaurants' },
    { name: 'restaurant-detail', route: `/restaurants/${RESTAURANT}` },
    { name: 'restaurant-detail-rating-zero', route: '/restaurants/77777777-7777-7777-7777-777777777777' },
    { name: 'restaurant-detail-rating-null', route: '/restaurants/88888888-8888-8888-8888-888888888888' },
    { name: 'lists-guest', route: '/lists' },
    { name: 'map', route: '/map' },
    { name: 'meals-guest', route: '/meals' },
    { name: 'signin', route: '/auth/signin' },
    { name: 'signup', route: '/auth/signup' },
    { name: 'not-found', route: '/rota-que-nao-existe' },
  ];

  const authPages: { name: string; route: string; auth: 'bruno' | 'chef' }[] = [
    { name: 'lists-auth', route: '/lists', auth: 'bruno' },
    { name: 'lists-auth-chef', route: '/lists', auth: 'chef' },
    { name: 'restaurant-create', route: '/restaurants/create', auth: 'bruno' },
    { name: 'meals-auth-chef', route: '/meals', auth: 'chef' },
    { name: 'meal-detail-organizer', route: '/meals/bbbbbbbb-0000-0000-0000-000000000001', auth: 'bruno' },
    { name: 'profile', route: `/users/${BRUNO.id}`, auth: 'bruno' },
  ];

  for (const viewport of Object.keys(VIEWPORTS)) {
    for (const p of guestPages) {
      summary.push(await shoot(browser, viewport, p.name, p.route, {}));
    }
    for (const p of authPages) {
      summary.push(await shoot(browser, viewport, p.name, p.route, { auth: p.auth }));
    }

    summary.push(
      await shoot(browser, viewport, 'home-release-popup', '/', {
        blockReleases: false,
        act: async (page) => {
          const text = await page.evaluate(() => document.body.innerText);
          const popup = /novidades|release|vers/i.test(text);
          return [`release-popup-visible: ${popup}`];
        },
      }),
    );

    summary.push(
      await shoot(browser, viewport, 'review-modal', `/restaurants/${RESTAURANT}`, {
        auth: 'bruno',
        act: async (page) => {
          const button = page.getByRole('button', { name: /avaliar/i }).first();
          if (!(await button.count())) return ['review-button-not-found'];
          await button.click();
          await page.waitForTimeout(1000);
          const text = await page.evaluate(() => document.body.innerText);
          return [`review-modal-open: ${/fotos da experiancia|experi/i.test(text)}`];
        },
      }),
    );

    summary.push(
      await shoot(browser, viewport, 'schedule-modal', `/restaurants/${RESTAURANT}`, {
        auth: 'bruno',
        act: async (page) => {
          const button = page.getByRole('button', { name: /agendar/i }).first();
          if (!(await button.count())) return ['schedule-button-not-found'];
          await button.click();
          await page.waitForTimeout(1000);
          return ['schedule-modal-open: true'];
        },
      }),
    );
  }

  await browser.close();
  writeFileSync(path.join(OUT, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
  const flagged = summary.filter((s) => s.status !== 'ok');
  console.log(`capture: ${summary.length} entries, ${flagged.length} flagged`);
  for (const s of flagged) console.log(s.viewport, s.page, s.status, s.notes.slice(0, 3).join(' | '));
}

if (require.main === module) {
  main();
}
