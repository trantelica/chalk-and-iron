// Stage 5D, in a real browser against Supabase's local version: the phone's
// Cardio screen (log, edit, delete, recent entries), a cardio row in a workout
// (heart, log, edit its log), and the planner (a cardio exercise made on the
// Exercises screen, a cardio row's distance and calories on Workouts and on a
// day of Active).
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
  const email = `cardio5d${Date.now()}${Math.floor(Math.random() * 1000)}@example.test`;
  await page.goto(`/register#code=${code}`);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Create passkey' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.waitForURL('**/app');
  return (await sql<{ id: string; time_zone: string }>(`select id, time_zone from public.profiles where email = $1`, [email]))[0];
}
const exId = async (uid: string, name: string) => (await sql<{ id: string }>(`select id from public.exercises where user_id = $1 and name = $2`, [uid, name]))[0].id;

test('the Cardio screen logs, edits and deletes an entry', async ({ page }) => {
  const me = await register(page, 'Cardio Screen');
  await page.getByRole('link', { name: 'Log cardio' }).click();
  await expect(page.getByRole('heading', { name: 'Cardio' })).toBeVisible();
  await page.getByLabel('Type').selectOption({ label: 'Outdoor Run' });
  await page.getByLabel('Minutes').fill('30');
  await page.getByLabel('Distance', { exact: true }).fill('5');
  await page.getByRole('button', { name: 'Unit km' }).click();
  await page.getByLabel('Calories').fill('320');
  await page.getByLabel('Notes (optional)').fill('easy pace');
  await page.getByRole('button', { name: 'Log cardio' }).click();
  const row = page.getByRole('group', { name: /Outdoor Run on/ });
  await expect(row.getByText('30:00 · 5 km · 320 kcal')).toBeVisible();
  await expect(row.getByText('easy pace')).toBeVisible();
  const saved = await sql<{ duration_seconds: number; distance: string; distance_unit: string; calories: number; notes: string }>(
    `select duration_seconds, distance::text, distance_unit, calories, notes from public.cardio_logs where user_id = $1`, [me.id]);
  expect(saved).toEqual([{ duration_seconds: 1800, distance: '5.000', distance_unit: 'km', calories: 320, notes: 'easy pace' }]);

  // Edit: minutes 35, distance cleared.
  await row.getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Minutes').fill('35');
  await page.getByLabel('Distance', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('group', { name: /Outdoor Run on/ }).getByText('35:00 · 320 kcal')).toBeVisible();
  expect((await sql<{ duration_seconds: number; distance: string | null }>(`select duration_seconds, distance::text from public.cardio_logs where user_id = $1`, [me.id]))[0])
    .toEqual({ duration_seconds: 2100, distance: null });

  // Delete asks twice.
  await page.getByRole('group', { name: /Outdoor Run on/ }).getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Yes, delete' }).click();
  await expect(page.getByText('No cardio yet.')).toBeVisible();
  expect(await sql(`select 1 from public.cardio_logs where user_id = $1`, [me.id])).toEqual([]);
});

test('a cardio row in a workout shows a heart, is logged, and its log can be edited', async ({ page }) => {
  const me = await register(page, 'Cardio Row Edit');
  const today = trainingDay(new Date(), me.time_zone);
  const w = (await sql<{ id: string }>(`insert into public.workouts (user_id, name) values ($1, 'Bike and Curl') returning id`, [me.id]))[0].id;
  await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, minutes) values ($1, $2, 0, $3, 8)`, [me.id, w, await exId(me.id, 'Stationary Bike')]);
  await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, sets, reps) values ($1, $2, 1, $3, 2, 10)`, [me.id, w, await exId(me.id, 'Barbell Curl')]);
  const c = (await sql<{ id: string }>(`insert into public.campaigns (user_id, name, start_date, week_count, status) values ($1, 'Heart', $2, 1, 'active') returning id`, [me.id, mondayOf(today)]))[0].id;
  await sql(`insert into public.campaign_days (user_id, campaign_id, week, weekday, workout_id) values ($1, $2, 1, $3, $4)`, [me.id, c, weekday(today), w]);
  await page.reload();
  await page.getByRole('link', { name: 'Start Bike and Curl' }).click();
  await expect(page.getByRole('heading', { name: 'Stationary Bike' })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('heading', { name: 'Stationary Bike' }).getByRole('img', { name: 'Cardio' })).toBeVisible();
  await page.getByRole('button', { name: 'Start exercise' }).click();
  await page.getByLabel('Calories').fill('90');
  await page.getByRole('button', { name: 'Log cardio' }).click();
  await expect(page.getByText('8:00 · 90 kcal')).toBeVisible();
  // The tray shows the heart on the cardio row only.
  await page.getByRole('button', { name: 'Pull down the full workout' }).click();
  await expect(page.locator('.tray-block').filter({ hasText: 'Stationary Bike' }).getByRole('img', { name: 'Cardio' })).toBeVisible();
  await expect(page.locator('.tray-block').filter({ hasText: 'Barbell Curl' }).getByRole('img', { name: 'Cardio' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Return to workout' }).click();
  // Edit the logged row.
  await page.getByRole('button', { name: 'Set 1 details' }).click();
  const sheet = page.getByRole('dialog', { name: /Stationary Bike: cardio/ });
  await sheet.getByLabel('Minutes').fill('9');
  await sheet.getByLabel('Calories').fill('110');
  await sheet.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('9:00 · 110 kcal')).toBeVisible();
  await page.locator('#log-btn').click(); // Next exercise
  await expect(page.getByRole('heading', { name: 'Barbell Curl' })).toBeVisible();
  await expect(page.getByText('Saved to your account')).toBeVisible({ timeout: 30000 });
  const e = await sql<{ duration_seconds: number; calories: number }>(`select duration_seconds, calories from public.cardio_entries where user_id = $1`, [me.id]);
  expect(e).toEqual([{ duration_seconds: 540, calories: 110 }]);
  // The Cardio screen lists it as logged in a workout, with no Edit button.
  await page.goto('/app/cardio');
  const row = page.getByRole('group', { name: /Stationary Bike on/ });
  await expect(row.getByText('In a workout: Bike and Curl')).toBeVisible();
  await expect(row.getByRole('button', { name: 'Edit' })).toHaveCount(0);
});

test('the planner makes a cardio exercise and edits a cardio row\'s distance and calories on Workouts and on a day', async ({ page }) => {
  const me = await register(page, 'Cardio Planner');
  const today = trainingDay(new Date(), me.time_zone);
  await page.goto('/planner/library/exercises');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Battle Ropes');
  await page.getByLabel(/Cardio exercise/).check();
  await page.getByRole('group', { name: 'Add an exercise' }).locator('label', { hasText: 'Equipment' }).locator('select').selectOption({ label: 'bodyweight' });
  await page.getByRole('button', { name: 'Add to library' }).click();
  await expect(page.getByLabel('Name of Battle Ropes')).toBeVisible({ timeout: 20000 });
  const made = await sql<{ is_cardio: boolean; default_unit: string; muscle_group_id: string | null }>(
    `select is_cardio, default_unit, muscle_group_id from public.exercises where user_id = $1 and name = 'Battle Ropes'`, [me.id]);
  expect(made).toEqual([{ is_cardio: true, default_unit: 'bw', muscle_group_id: null }]);
  await expect(page.getByLabel('Name of Battle Ropes')).toBeVisible();
  await expect(page.getByRole('row', { name: /Battle Ropes/ }).locator('.tag', { hasText: 'Cardio' })).toBeVisible();

  // Workouts: a cardio row's distance and calories.
  const w = (await sql<{ id: string }>(`insert into public.workouts (user_id, name) values ($1, 'Row Day') returning id`, [me.id]))[0].id;
  await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, minutes, distance, distance_unit, calories) values ($1, $2, 0, $3, 10, 2, 'km', 120)`, [me.id, w, await exId(me.id, 'Rowing Machine')]);
  await page.goto('/planner/library/workouts');
  await expect(page.getByLabel('Distance of row 1')).toHaveValue('2');
  await page.getByLabel('Distance of row 1').fill('2.5');
  await page.getByLabel('Distance of row 1').blur();
  await expect.poll(async () => (await sql(`select distance::text d from public.workout_items where workout_id = $1`, [w]))[0], { timeout: 20000 }).toEqual({ d: '2.500' });
  await expect(page.locator('.cell-mark.saved').first()).toBeVisible({ timeout: 15000 });
  await page.getByLabel('Distance unit of row 1').selectOption('mi');
  await expect.poll(async () => (await sql(`select distance_unit u from public.workout_items where workout_id = $1`, [w]))[0], { timeout: 20000 }).toEqual({ u: 'mi' });
  await page.waitForTimeout(1000); // let the screen take the new unit before the next edit
  await page.getByLabel('Calories of row 1').fill('150');
  await page.getByLabel('Calories of row 1').blur();
  await expect.poll(async () => (await sql(`select distance::text d, distance_unit u, calories c from public.workout_items where workout_id = $1`, [w]))[0], { timeout: 20000 }).toEqual({ d: '2.500', u: 'mi', c: 150 });

  // Active: a day changes the distance and clears the calories.
  const c = (await sql<{ id: string }>(`insert into public.campaigns (user_id, name, start_date, week_count, status) values ($1, 'Row Run', $2, 1, 'active') returning id`, [me.id, mondayOf(today)]))[0].id;
  await sql(`insert into public.campaign_days (user_id, campaign_id, week, weekday, workout_id) values ($1, $2, 1, $3, $4)`, [me.id, c, weekday(today), w]);
  await page.goto('/planner/active');
  await page.getByRole('button', { name: /Row Day/ }).click();
  await page.getByLabel('Distance of row 1 this day').fill('4');
  await page.getByLabel('Distance of row 1 this day').blur();
  await expect.poll(async () => (await sql(`select minutes, distance::text d, distance_unit u, calories c from public.campaign_day_overrides where user_id = $1`, [me.id]))[0], { timeout: 20000 }).toEqual({ minutes: 10, d: '4.000', u: 'mi', c: 150 });
  await expect(page.getByLabel('Distance of row 1 this day')).toHaveValue('4');
  await page.getByLabel('Calories of row 1 this day').fill('');
  await page.getByLabel('Calories of row 1 this day').blur();
  await expect.poll(async () => (await sql(`select minutes, distance::text d, calories c from public.campaign_day_overrides where user_id = $1`, [me.id]))[0], { timeout: 20000 }).toEqual({ minutes: 10, d: '4.000', c: null });
});
