// Stage 5B, in a real browser against Supabase's local version: a workout
// with a cardio row runs on the phone, the row is logged as a time with its
// distance and calories, reaches the account as a cardio entry marked as from
// a workout, and History shows it. The real cardio screens come in stage 5D;
// this checks that the cardio data breaks nothing on the screens there now.
import { expect, test, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { mondayOf, trainingDay, weekday } from '../../src/rules/days';

async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const c = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await c.connect();
  try { return (await c.query(text, params)).rows as T[]; } finally { await c.end(); }
}

async function register(page: Page, name: string) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  const code = randomBytes(24).toString('hex');
  await sql(`insert into public.invites (code_hash, purpose, label) values (app.hash_code($1), 'invite', $2)`, [code, name]);
  const email = `cardio${Date.now()}@example.test`;
  await page.goto(`/register#code=${code}`);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Create passkey' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.waitForURL('**/app');
  return (await sql<{ id: string; time_zone: string }>(`select id, time_zone from public.profiles where email = $1`, [email]))[0];
}

test('a workout with a cardio row runs on the phone, logs a time, and shows in History', async ({ page }) => {
  const me = await register(page, 'Cardio Cam');
  const today = trainingDay(new Date(), me.time_zone);
  const ex = async (name: string) => (await sql<{ id: string }>(`select id from public.exercises where user_id = $1 and name = $2`, [me.id, name]))[0].id;
  const w = (await sql<{ id: string }>(`insert into public.workouts (user_id, name) values ($1, 'Row and Curl') returning id`, [me.id]))[0].id;
  await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, minutes, distance, distance_unit) values ($1, $2, 0, $3, 10, 2, 'km')`, [me.id, w, await ex('Rowing Machine')]);
  await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, sets, reps) values ($1, $2, 1, $3, 2, 10)`, [me.id, w, await ex('Barbell Curl')]);
  const c = (await sql<{ id: string }>(`insert into public.campaigns (user_id, name, start_date, week_count, status) values ($1, 'Engine', $2, 1, 'active') returning id`, [me.id, mondayOf(today)]))[0].id;
  await sql(`insert into public.campaign_days (user_id, campaign_id, week, weekday, workout_id) values ($1, $2, 1, $3, $4)`, [me.id, c, weekday(today), w]);

  await page.reload();
  await page.getByRole('link', { name: 'Start Row and Curl' }).click();
  await expect(page.getByRole('heading', { name: 'Rowing Machine' })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('Planned: 10 min · 2 km')).toBeVisible();
  await page.getByRole('button', { name: 'Start exercise' }).click();
  await page.getByLabel('Minutes').fill('12');
  await page.getByLabel('Distance').fill('2.4');
  await page.getByLabel('Calories').fill('150');
  await page.getByRole('button', { name: 'Log cardio' }).click();
  await expect(page.getByText('12:00 · 2.4 km · 150 kcal')).toBeVisible();
  await page.locator('#log-btn').click(); // Next exercise
  await expect(page.getByRole('heading', { name: 'Barbell Curl' })).toBeVisible();
  await expect(page.getByText('Saved to your account')).toBeVisible({ timeout: 30000 });

  const entries = await sql<{ duration_seconds: number; distance: string; calories: number; from_workout: boolean; workout_name: string }>(
    `select duration_seconds, distance::text, calories, from_workout, workout_name from public.cardio_entries where user_id = $1`, [me.id]);
  expect(entries).toEqual([{ duration_seconds: 720, distance: '2.400', calories: 150, from_workout: true, workout_name: 'Row and Curl' }]);

  // History in the planner shows the session and its cardio row.
  await page.goto('/planner/history');
  await page.getByRole('row', { name: /Row and Curl/ }).click();
  await expect(page.getByText('12:00 · 2.4 km · 150 kcal')).toBeVisible();
});

// A cardio row is skipped like any exercise, from the tray (Nate, 3 Dec 2026).
test('a cardio row can be skipped from the tray, and the account keeps it as Skipped', async ({ page }) => {
  const me = await register(page, 'Cardio Skip');
  const today = trainingDay(new Date(), me.time_zone);
  const ex = async (name: string) => (await sql<{ id: string }>(`select id from public.exercises where user_id = $1 and name = $2`, [me.id, name]))[0].id;
  const w = (await sql<{ id: string }>(`insert into public.workouts (user_id, name) values ($1, 'Bike and Curl') returning id`, [me.id]))[0].id;
  await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, minutes) values ($1, $2, 0, $3, 8)`, [me.id, w, await ex('Stationary Bike')]);
  await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, sets, reps) values ($1, $2, 1, $3, 2, 10)`, [me.id, w, await ex('Barbell Curl')]);
  const c = (await sql<{ id: string }>(`insert into public.campaigns (user_id, name, start_date, week_count, status) values ($1, 'Skip Test', $2, 1, 'active') returning id`, [me.id, mondayOf(today)]))[0].id;
  await sql(`insert into public.campaign_days (user_id, campaign_id, week, weekday, workout_id) values ($1, $2, 1, $3, $4)`, [me.id, c, weekday(today), w]);

  await page.reload();
  await page.getByRole('link', { name: 'Start Bike and Curl' }).click();
  await expect(page.getByRole('heading', { name: 'Stationary Bike' })).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Pull down the full workout' }).click();
  await page.locator('.tray-block').filter({ hasText: 'Stationary Bike' }).getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.locator('.tray-block').filter({ hasText: 'Stationary Bike' }).getByText('Skipped')).toBeVisible();
  await page.locator('.tray-block').filter({ hasText: 'Barbell Curl' }).getByRole('button', { name: /Barbell Curl/ }).click();
  await expect(page.getByRole('heading', { name: 'Barbell Curl' })).toBeVisible();
  await expect(page.getByText('Saved to your account')).toBeVisible({ timeout: 30000 });

  const rows = await sql<{ state: string; planned_minutes: number }>(
    `select x.state, x.planned_minutes from public.session_exercises x join public.exercises e on e.id = x.exercise_id
     where x.user_id = $1 and e.name = 'Stationary Bike'`, [me.id]);
  expect(rows).toEqual([{ state: 'skipped', planned_minutes: 8 }]);
});
