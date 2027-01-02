import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from './base';
import { pagedBackend, type Backend } from './perf/backend';
import { profileOf, sessionFor, signIn, type FixtureUser } from './perf/interaction';

const ALICE: FixtureUser = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  email: 'alice@example.com',
  name: 'Alice Fixture',
  code: 'FL00000A',
};
const BRUNO: FixtureUser = {
  id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  email: 'bruno@example.com',
  name: 'Bruno Fixture',
  code: 'FL00000B',
};
const PERSONAL_PATHS = [`/users/${ALICE.code}`, '/lists', '/meals'];
const LEGACY_PREFIXES = ['user_profile_', 'user_reviews_', 'user_lists_', 'user_restaurants_', 'user_drafts_'];

test.use({ serviceWorkers: 'block' });

async function serveSessions(context: BrowserContext, backend: Backend) {
  let current: FixtureUser | null = null;
  await context.route('**/auth/v1/**', (route) => {
    const request = route.request();
    if (request.url().includes('/logout')) {
      current = null;
      backend.setViewer(null);
      return route.fulfill({ status: 204, body: '' });
    }
    if (request.url().includes('/token')) {
      const { email } = request.postDataJSON() as { email?: string };
      current = email === BRUNO.email ? BRUNO : ALICE;
      backend.setViewer(current);
      return route.fulfill({ json: sessionFor(current) });
    }
    return current
      ? route.fulfill({ json: sessionFor(current).user })
      : route.fulfill({ status: 401, json: {} });
  });
  await context.route('**/rest/v1/profiles?*', (route) =>
    current ? route.fulfill({ json: profileOf(current) }) : route.fulfill({ json: [] }),
  );
  return {
    startAs: (user: FixtureUser) => {
      current = user;
      backend.setViewer(user);
    },
  };
}

async function watchFor(page: Page, name: string) {
  await page.evaluate((needle) => {
    const target = window as unknown as { leaks: string[]; sameDocument: boolean };
    target.leaks = [];
    target.sameDocument = true;
    const frame = () => {
      if (document.body.innerText.includes(needle)) target.leaks.push(window.location.pathname);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, name);
}

const leaksOf = (page: Page) =>
  page.evaluate(() => {
    const target = window as unknown as { leaks?: string[]; sameDocument?: boolean };
    return { sameDocument: target.sameDocument === true, leaks: [...new Set(target.leaks)] };
  });

async function visitWithin(page: Page, path: string) {
  await page.evaluate((href) => {
    const { next } = window as unknown as { next: { router: { push: (href: string) => void } } };
    next.router.push(href);
  }, path);
  await page.waitForURL((url) => url.pathname === path);
  await page.waitForLoadState('networkidle');
}

async function signOutFromMenu(page: Page) {
  await page.getByRole('button', { name: 'Menu do utilizador' }).click();
  await page.getByRole('button', { name: 'Sair' }).click();
  await page.waitForURL((url) => url.pathname === '/');
  await expect(page.getByRole('link', { name: 'Entrar' }).first()).toBeVisible();
}

async function signInFromForm(page: Page, user: FixtureUser) {
  await visitWithin(page, '/auth/signin');
  await page.locator('#email').fill(user.email);
  await page.locator('#password').fill('fixture-password');
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL((url) => url.pathname === '/restaurants');
  await expect(page.getByRole('button', { name: 'Menu do utilizador' })).toBeVisible();
}

const legacyKeys = (page: Page) =>
  page.evaluate(
    (prefixes) =>
      [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((key) =>
        prefixes.some((prefix) => key.startsWith(prefix)),
      ),
    LEGACY_PREFIXES,
  );

test.describe('Session isolation', () => {
  test('nothing from the first account reaches the second one in the same tab', async ({ context, page }) => {
    const backend = await pagedBackend(context, ALICE);
    await signIn(context, ALICE);
    const sessions = await serveSessions(context, backend);
    sessions.startAs(ALICE);

    await page.goto('/');
    await page.waitForLoadState('networkidle');
    for (const path of PERSONAL_PATHS) {
      await visitWithin(page, path);
      await expect(page.getByText(ALICE.name).first()).toBeVisible();
    }

    await page.evaluate((key) => {
      localStorage.setItem(key, JSON.stringify({ v: 1, data: { text: 'rascunho de alice' } }));
    }, `user_drafts_review@${ALICE.id}`);
    await page.evaluate((userId) => {
      sessionStorage.setItem(
        'foodlister:offline-queue',
        JSON.stringify([{ type: 'like', ids: ['l1'], desired: true, userId, at: Date.now() }]),
      );
    }, ALICE.id);

    await signOutFromMenu(page);
    await watchFor(page, ALICE.name);
    expect(await legacyKeys(page)).toEqual([]);
    expect(await page.evaluate(() => sessionStorage.getItem('foodlister:offline-queue'))).toBeNull();
    await visitWithin(page, '/lists');

    await signInFromForm(page, BRUNO);
    for (const path of ['/lists', '/meals', `/users/${BRUNO.code}`]) {
      await visitWithin(page, path);
      await expect(page.getByText(BRUNO.name).first()).toBeVisible();
    }
    const aliceDrafts = await page.evaluate((suffix) =>
      Object.keys(localStorage).filter((key) => key.startsWith('user_drafts_') && key.endsWith(suffix)),
      `@${ALICE.id}`,
    );
    expect(aliceDrafts).toEqual([]);
    for (let step = 0; step < 4; step += 1) {
      await page.evaluate(() => window.history.back());
      await page.waitForLoadState('networkidle');
    }

    expect(await leaksOf(page)).toEqual({ sameDocument: true, leaks: [] });
  });

  test('a request answered after signing out stays out of the next session', async ({ context, page }) => {
    const backend = await pagedBackend(context, ALICE);
    await signIn(context, ALICE);
    const sessions = await serveSessions(context, backend);
    sessions.startAs(ALICE);

    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const late = backend.hold('/api/lists');
    await page.evaluate(() => {
      const { next } = window as unknown as { next: { router: { push: (href: string) => void } } };
      next.router.push('/lists');
    });
    await late.arrived;

    await signOutFromMenu(page);
    await watchFor(page, ALICE.name);
    late.release();
    await signInFromForm(page, BRUNO);
    await visitWithin(page, '/lists');
    await expect(page.getByText(BRUNO.name).first()).toBeVisible();

    expect(await leaksOf(page)).toEqual({ sameDocument: true, leaks: [] });
  });
});
