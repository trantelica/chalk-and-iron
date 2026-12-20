// Spec Section 5, "Loading and error screens", in a real browser: a slow page
// shows a loading screen in its own shape (not a blank page), in every skin;
// a failing page shows the plain error screen with Try again and Home, and
// Try again brings the page back. The server's test hook (src/server/e2e-fault.ts)
// slows or fails a request that carries the header x-e2e-fault.
import { expect, test, type Page } from '@playwright/test';
import { register, sql } from './helpers';

let fault: 'slow' | 'error' | null = null;

async function useFaults(page: Page) {
  await page.route('http://localhost:3000/**', (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    // A prefetch (Next.js reading a linked page ahead, on hover or in view) is never slowed or failed:
    // the tap that follows would wait on it, and the loading screen would never show.
    if (!fault || path.startsWith('/_next/static') || path.startsWith('/api/') || req.headers()['next-router-prefetch']) return route.continue();
    return route.continue({ headers: { ...req.headers(), 'x-e2e-fault': fault } });
  });
}

test('a slow page shows a loading screen in its own shape, in every skin, and then the page', async ({ page }) => {
  const email = await register(page, 'Loading Lena');
  await useFaults(page);
  for (const skin of ['chalk', 'arcade', 'liquid']) {
    await sql('update public.profiles set skin = $1 where lower(email) = lower($2)', [skin, email]);
    fault = 'slow';
    // Phone Settings, opened fresh: the loading screen is there while the page waits.
    await page.goto('/app/settings', { waitUntil: 'commit' });
    await expect(page.locator('.loading-line')).toHaveText('Loading…');
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await expect(page.locator('.skel').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Look' })).toBeVisible({ timeout: 20000 });
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  }
  fault = null;

  // Reduce Motion: the grey blocks do not pulse.
  fault = 'slow';
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/app/settings', { waitUntil: 'commit' });
  await expect(page.locator('.skel').first()).toBeVisible();
  expect(await page.locator('.skel').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
  await expect(page.getByRole('heading', { name: 'Look' })).toBeVisible({ timeout: 20000 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // Home to Coach by tapping a link: the loading screen shows while the Coach page is read.
  fault = null;
  await page.goto('/app');
  const coach = page.getByRole('link', { name: 'Open the Coach screen' });
  await expect(coach).toBeVisible();
  // As on the phone, where a link in view is read ahead: let that finish before the page turns slow.
  await coach.scrollIntoViewIfNeeded();
  await coach.hover();
  await page.waitForTimeout(1000);
  fault = 'slow';
  await coach.click();
  await expect(page.locator('.loading-line')).toHaveText('Loading…');
  fault = null;
  await expect(page.getByRole('heading', { name: 'Coach' })).toBeVisible({ timeout: 20000 });
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);

  // The planner on a computer.
  fault = 'slow';
  await page.goto('/planner/active', { waitUntil: 'commit' });
  await expect(page.locator('.loading-line')).toHaveText('Loading…');
  await expect(page.getByRole('heading', { name: 'Planner' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Library' })).toBeVisible({ timeout: 20000 });
  fault = null;
});

test('a failing page shows the error screen, and Try again brings the page back', async ({ page }) => {
  await register(page, 'Failing Finn');
  await useFaults(page);
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  fault = 'error';
  await page.goto('/app/settings');
  await expect(page.getByText("This page didn't load. Check your connection, then try again.")).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/app');
  // The technical message is never shown on the screen; it goes to the console.
  await expect(page.getByText('Forced test failure')).toHaveCount(0);
  expect(errors.length).toBeGreaterThan(0);

  fault = null;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Look' })).toBeVisible({ timeout: 20000 });

  // The planner has its own error screen, with its own Home.
  fault = 'error';
  await page.goto('/planner/active');
  await expect(page.getByText("This page didn't load.")).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/planner');
  fault = null;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('link', { name: 'Library' })).toBeVisible({ timeout: 20000 });
});
