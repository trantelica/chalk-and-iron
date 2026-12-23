// The fresh check of fix-order items 1 to 6 (20 Dec), in a real browser:
// every phone page that finished is kept on the phone for a weak signal, but
// an error screen, which the server now answers with "200 OK", never is; and
// joining from an invite drops the kept pages of whoever used the browser
// before, even ones kept while the join page was open (public/sw.js,
// src/components/page-ready.tsx, src/lib/phone-store.ts forgetKeptPages).
import { expect, test, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { register, sql } from './helpers';

const CACHE = 'ci-app-v3';
const isKept = (page: Page, path: string) =>
  page.evaluate(async ({ name, p }) => !!(await (await caches.open(name)).match(p)), { name: CACHE, p: path });

async function withWorker(page: Page) {
  // The workout screen turns on the service worker; later pages go through it.
  await page.goto('/app/workout');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.goto('/app');
  await expect(page.getByRole('heading', { name: 'Chalk and Iron' })).toBeVisible();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

test('every phone page that finished is kept, and an error screen never is', async ({ page, context }) => {
  await register(page, 'Kept Kim');
  await withWorker(page);

  // Each phone page, opened fresh, carries the marker, so the phone keeps it.
  for (const path of ['/app', '/app/workout', '/app/cardio', '/app/coach', '/app/settings']) {
    await page.goto(path);
    await expect.poll(() => isKept(page, path), { message: path, timeout: 15000 }).toBe(true);
  }

  // The settings page fails on the server: the error screen shows, and the kept copy stays the real page.
  await page.evaluate(async (name) => { await (await caches.open(name)).delete('/app/settings'); }, CACHE);
  await context.route((url) => url.pathname === '/app/settings', (route) =>
    route.continue({ headers: { ...route.request().headers(), 'x-e2e-fault': 'error' } }));
  await page.goto('/app/settings');
  await expect(page.getByText("This page didn't load. Check your connection, then try again.")).toBeVisible({ timeout: 20000 });
  // The worker reads the whole page in the background before deciding; give it time, then check.
  await page.waitForTimeout(2000);
  expect(await isKept(page, '/app/settings')).toBe(false);
  await context.unrouteAll({ behavior: 'ignoreErrors' });

  // Working again: the real page is kept.
  await page.goto('/app/settings');
  await expect(page.getByRole('heading', { name: 'Look' })).toBeVisible({ timeout: 20000 });
  await expect.poll(() => isKept(page, '/app/settings'), { timeout: 15000 }).toBe(true);
});

test('joining from an invite drops the kept phone pages of whoever used the browser before', async ({ page }) => {
  await register(page, 'Before Bea');
  await withWorker(page);
  await expect.poll(() => isKept(page, '/app'), { timeout: 15000 }).toBe(true);

  // Someone else joins in the same browser, without signing the first person out.
  const code = randomBytes(24).toString('hex');
  await sql(`insert into public.invites (code_hash, purpose, label) values (app.hash_code($1), 'invite', 'After Abe')`, [code]);
  await page.goto(`/register#code=${code}`);
  await expect(page.getByLabel('Email')).toBeVisible();
  await expect.poll(() => isKept(page, '/app')).toBe(false);
  // A page of the first person kept again while the join page is open (a late background save).
  await page.evaluate(async (name) => {
    await (await caches.open(name)).put('/app', new Response('<main>Before Bea</main>', { headers: { 'content-type': 'text/html' } }));
  }, CACHE);
  expect(await isKept(page, '/app')).toBe(true);

  await page.getByLabel('Email').fill(`after${Date.now()}@example.test`);
  await page.getByRole('button', { name: 'Create passkey' }).click();
  await expect(page.getByText('Your account is ready.')).toBeVisible();
  // Signed in as the new person: nothing of the first person is kept.
  expect(await isKept(page, '/app')).toBe(false);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.waitForURL('**/app');
  await expect(page.getByText('Hi, After Abe')).toBeVisible();
});
