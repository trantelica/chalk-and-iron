// Usage on the Admin page (28 Dec 2026), in a real browser against Supabase's
// local version: opening the app notes a use once, and the Admin page shows it.
import { expect, test } from '@playwright/test';
import { profileRow, register, sql } from './helpers';

const rowsOf = (id: unknown) => sql<{ day: string; signed_in_at: Date; last_used_at: Date }>(`select * from public.usage_days where user_id = $1`, [id]);

test('opening the app notes a use once, and Admin shows it', async ({ page }) => {
  let notes = 0;
  page.on('request', (r) => { if (r.url().includes('/rpc/record_use')) notes += 1; });
  const email = await register(page, 'Usage Uma');
  const me = await profileRow(email);
  await expect.poll(async () => (await rowsOf(me.id)).length).toBe(1);

  // Another page by a link in the app, inside ten minutes: nothing more is sent.
  const sent = notes;
  await page.getByRole('link', { name: 'Settings' }).first().click();
  await page.waitForURL('**/app/settings');
  await page.waitForLoadState('networkidle');
  expect(notes).toBe(sent);

  // A full reload notes it again, on the same row: one day, one sign-in.
  const first = (await rowsOf(me.id))[0];
  await page.goto('/app');
  await expect.poll(async () => (await rowsOf(me.id))[0].last_used_at.getTime()).toBeGreaterThan(first.last_used_at.getTime());
  expect(await rowsOf(me.id)).toHaveLength(1);

  await sql(`update public.profiles set is_admin = true where id = $1`, [me.id]);
  await page.goto('/planner/admin');
  const row = page.getByRole('heading', { name: 'Usage' }).locator('xpath=following-sibling::div[1]//tbody/tr').filter({ hasText: 'Usage Uma' });
  await expect(row).toHaveCount(1);
  const cells = row.locator('td');
  await expect(cells.nth(1)).not.toHaveText('–'); // last used
  await expect(cells.nth(2)).toHaveText('1');     // days used
  await expect(cells.nth(3)).toHaveText('0');     // workouts, last 30 days
  await expect(cells.nth(4)).toHaveText('0');     // workouts, all
  await expect(cells.nth(5)).toHaveText('–');     // last workout
  await expect(cells.nth(6)).toHaveText('1');     // sign-ins
});

test('signed out, nothing is sent', async ({ page }) => {
  let notes = 0;
  page.on('request', (r) => { if (r.url().includes('/rpc/record_use')) notes += 1; });
  await page.goto('/signin');
  await page.goto('/app'); // sends a signed-out person to sign-in
  await page.waitForURL('**/signin**');
  await page.waitForLoadState('networkidle');
  expect(notes).toBe(0);
});
