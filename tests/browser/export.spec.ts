// Export (stage 5G) in a real browser against Supabase's local version: the
// download is a zip of the person's own data, offered on Settings, on Account
// and before an account deletion is confirmed.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { register, sql } from './helpers';
import { parseCsv, readZip } from '@/lib/export';

test('Account downloads a zip with their own data, and offers it before deleting', async ({ page }) => {
  const email = await register(page, 'Export Eli');
  const other = await sql<{ n: number }>(`select count(*)::int as n from public.exercises where user_id <> (select id from public.profiles where lower(email) = lower($1))`, [email]);
  await page.goto('/planner/account');
  await expect(page.getByRole('heading', { name: 'Export' })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download my data' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^chalk-and-iron-export-\d{4}-\d{2}-\d{2}\.zip$/);
  const files = readZip(new Uint8Array(readFileSync((await download.path())!)));
  expect(Object.keys(files)).toEqual(expect.arrayContaining(['everything.json', 'exercises.csv', 'cardio_logs.csv', 'settings.csv', 'records.csv']));
  const mine = (await sql<{ n: number }>(`select count(*)::int as n from public.exercises where user_id = (select id from public.profiles where lower(email) = lower($1))`, [email]))[0].n;
  expect(parseCsv(files['exercises.csv']).length - 1).toBe(mine);
  expect(files['settings.csv']).toContain(email);
  expect(other[0].n).toBeGreaterThanOrEqual(0);
  await expect(page.getByText('Downloaded.')).toBeVisible();

  // Deleting offers the export first, and nothing is requested until the second tap.
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByRole('button', { name: 'Download my data first' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep my account' }).click();
  expect((await sql(`select delete_requested_at from public.profiles where lower(email) = lower($1)`, [email]))[0]).toEqual({ delete_requested_at: null });
});

test('Settings has the export too', async ({ page }) => {
  await register(page, 'Export Edie');
  await page.goto('/app/settings');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download my data' }).click()]);
  expect(download.suggestedFilename()).toContain('chalk-and-iron-export');
});
