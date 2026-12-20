// Fix-order item 4b (design Section 6): on a connection that neither fails
// nor answers, a phone page shows its kept copy after about 2.5 seconds
// instead of a blank screen, and a good connection still gets the fresh page.
import { expect, test } from '@playwright/test';
import { register } from './helpers';

test('a phone page on a hung connection opens from the kept copy within a few seconds', async ({ page, context }) => {
  await register(page, 'Slow Sam');

  // The workout screen turns on the service worker; Home is then kept once it is opened fresh.
  await page.goto('/app/workout');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.goto('/app');
  await expect(page.getByRole('heading', { name: 'Chalk and Iron' })).toBeVisible();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.waitForFunction(async () => !!(await (await caches.open('ci-app-v2')).match('/app')));

  // The network for Home now hangs: it never answers and never fails.
  let asked = 0;
  await context.route((url) => url.pathname === '/app', () => { asked++; });
  const start = Date.now();
  await page.goto('/app', { waitUntil: 'commit', timeout: 15000 });
  await expect(page.getByRole('heading', { name: 'Chalk and Iron' })).toBeVisible({ timeout: 10000 });
  const took = Date.now() - start;
  expect(asked).toBeGreaterThan(0);
  expect(took).toBeGreaterThanOrEqual(2000);
  expect(took).toBeLessThan(10000);

  // The connection is good again: the page is fetched from the network, and the fresh one is kept.
  await context.unrouteAll({ behavior: 'ignoreErrors' });
  await page.evaluate(async () => { await (await caches.open('ci-app-v2')).delete('/app'); });
  let fetched = 0;
  await context.route((url) => url.pathname === '/app', (route) => { fetched++; return route.continue(); });
  await page.goto('/app');
  await expect(page.getByRole('heading', { name: 'Chalk and Iron' })).toBeVisible();
  expect(fetched).toBeGreaterThan(0);
  await page.waitForFunction(async () => !!(await (await caches.open('ci-app-v2')).match('/app')));
  await context.unrouteAll({ behavior: 'ignoreErrors' });
});
