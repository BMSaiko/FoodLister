import { expect, test, type Page } from '@playwright/test';
import { FIXTURE_USER, delayRsc, mockBackend, signIn } from './interaction';

const ROUTES = [
  '/',
  '/restaurants',
  '/lists',
  '/map',
  '/restaurants/restaurant-0',
  '/lists/list-0',
  '/feed',
  '/meals',
  '/meals/meal-0',
  '/roulette',
  '/notifications',
  `/users/${FIXTURE_USER.id}`,
  '/users/settings',
];

function movingAnimations(page: Page) {
  return page.evaluate(() =>
    document.getAnimations().flatMap((animation) => {
      const effect = animation.effect as KeyframeEffect | null;
      if (!effect) return [];
      const timing = effect.getComputedTiming();
      const moves = effect
        .getKeyframes()
        .some((frame) => ['transform', 'translate', 'scale', 'rotate'].some((property) => property in frame));
      const long = Number(timing.duration) > 150;
      const endless = timing.iterations === Infinity;
      if (!endless && !(moves && long)) return [];
      const target = effect.target as Element | null;
      return [`${target?.tagName}.${String(target?.getAttribute('class')).slice(0, 60)}`];
    }),
  );
}

test.beforeEach(async ({ context }) => {
  await mockBackend(context);
  await signIn(context);
  await delayRsc(context, 1500);
});

for (const path of ROUTES) {
  test(`reduced motion keeps ${path} still`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path, { waitUntil: 'commit' });
    await page.waitForLoadState('domcontentloaded');
    const loading = await movingAnimations(page);
    await page.waitForLoadState('networkidle');
    const loaded = await movingAnimations(page);
    expect([...loading, ...loaded]).toEqual([]);
  });
}
