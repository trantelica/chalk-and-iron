// Opening from the kept copy (design Section 6). Fix-order item 4b: on a
// connection that neither fails nor answers, a phone page shows its kept copy
// after about 2.5 seconds instead of a blank screen, and a good connection
// still gets the fresh page. Home (23 Dec): its kept copy at once, always,
// then it brings itself up to date in place.
import { expect, test, type Page } from '@playwright/test';
import { register, sql } from './helpers';

test('a phone page on a hung connection opens from the kept copy within a few seconds', async ({ page, context }) => {
  await register(page, 'Slow Sam');

  // The workout screen turns on the service worker; the Coach screen is then kept once it is opened fresh.
  await page.goto('/app/workout');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.goto('/app/coach');
  await expect(page.locator('[data-ci-page]')).toBeAttached();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.waitForFunction(async () => !!(await (await caches.open('ci-app-v3')).match('/app/coach')));

  // The network for the Coach screen now hangs: it never answers and never fails.
  let asked = 0;
  await context.route((url) => url.pathname === '/app/coach', () => { asked++; });
  const start = Date.now();
  await page.goto('/app/coach', { waitUntil: 'commit', timeout: 15000 });
  await expect(page.locator('[data-ci-page]')).toBeAttached({ timeout: 10000 });
  const took = Date.now() - start;
  expect(asked).toBeGreaterThan(0);
  expect(took).toBeGreaterThanOrEqual(2000);
  expect(took).toBeLessThan(10000);

  // The connection is good again: the page is fetched from the network, and the fresh one is kept.
  await context.unrouteAll({ behavior: 'ignoreErrors' });
  await page.evaluate(async () => { await (await caches.open('ci-app-v3')).delete('/app/coach'); });
  let fetched = 0;
  await context.route((url) => url.pathname === '/app/coach', (route) => { fetched++; return route.continue(); });
  await page.goto('/app/coach');
  await expect(page.locator('[data-ci-page]')).toBeAttached();
  expect(fetched).toBeGreaterThan(0);
  await page.waitForFunction(async () => !!(await (await caches.open('ci-app-v3')).match('/app/coach')));
  await context.unrouteAll({ behavior: 'ignoreErrors' });
});

/** Signed in, with the service worker on and Home kept. */
async function homeKept(page: Page, name: string) {
  const email = await register(page, name);
  await page.goto('/app/workout');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.goto('/app');
  await expect(page.getByText(`Hi, ${name}`)).toBeVisible();
  await page.waitForFunction(async () => !!(await (await caches.open('ci-app-v3')).match('/app')));
  return email;
}

test('Home opens from its kept copy at once, then shows what changed without a new page', async ({ page, context }) => {
  const email = await homeKept(page, 'Quick Quinn');
  await sql(`update public.profiles set display_name = 'Quinn Renamed' where lower(email) = lower($1)`, [email]);

  // The server takes 4 seconds to answer: Home is there long before that, as it was kept.
  await context.route((url) => url.pathname === '/app', async (route) => {
    if (route.request().headers().rsc === undefined) await new Promise((r) => { setTimeout(r, 4000); });
    await route.continue();
  });
  const start = Date.now();
  await page.goto('/app', { waitUntil: 'commit' });
  await expect(page.getByText('Hi, Quick Quinn')).toBeVisible();
  expect(Date.now() - start).toBeLessThan(2500);
  await page.evaluate(() => { (window as { samePage?: boolean }).samePage = true; });

  // Then it updates itself, on the same page, and the fresh copy is the one kept.
  await expect(page.getByText('Hi, Quinn Renamed')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(() => (window as { samePage?: boolean }).samePage)).toBe(true);
  expect(await page.evaluate(async () => (await (await (await caches.open('ci-app-v3')).match('/app'))!.text()).includes('Quinn Renamed'))).toBe(true);
  await context.unrouteAll({ behavior: 'ignoreErrors' });
});

test('a sign-in that ran out still ends at sign-in, and Home is no longer kept', async ({ page, context }) => {
  await homeKept(page, 'Expired Ellis');
  await context.clearCookies();
  await page.goto('/app', { waitUntil: 'commit' });
  await page.waitForURL('**/signin**', { timeout: 15000 });
  expect(await page.evaluate(async () => !!(await (await caches.open('ci-app-v3')).match('/app')))).toBe(false);
});
