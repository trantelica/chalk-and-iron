// Fix-order item 10, in a real browser against Supabase's local version: the
// planner picks exercises by typing in a search box (a combobox) instead of
// scrolling a drop-down: on Library > Workouts (each row, and Add exercise),
// on Active (a day's exercise, where a lift swaps only with a lift and cardio
// only with cardio) and in the exercise panel.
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
  const email = `picker${Date.now()}${Math.floor(Math.random() * 1e6)}@example.test`;
  await page.goto(`/register#code=${code}`);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Create passkey' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.waitForURL('**/app');
  return (await sql<{ id: string; time_zone: string }>(`select id, time_zone from public.profiles where email = $1`, [email]))[0];
}
const exId = async (uid: string, name: string) => (await sql<{ id: string }>(`select id from public.exercises where user_id = $1 and name = $2`, [uid, name]))[0].id;

/** "Mixed Day": a bench press row and a rowing row, on today in an active campaign. */
async function seed(me: { id: string; time_zone: string }) {
  const today = trainingDay(new Date(), me.time_zone);
  const w = (await sql<{ id: string }>(`insert into public.workouts (user_id, name) values ($1, 'Mixed Day') returning id`, [me.id]))[0].id;
  await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, sets, reps) values ($1, $2, 0, $3, 3, 8)`, [me.id, w, await exId(me.id, 'Barbell Bench Press')]);
  await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, minutes) values ($1, $2, 1, $3, 10)`, [me.id, w, await exId(me.id, 'Rowing Machine')]);
  const c = (await sql<{ id: string }>(`insert into public.campaigns (user_id, name, start_date, week_count, status) values ($1, 'Picker Block', $2, 1, 'active') returning id`, [me.id, mondayOf(today)]))[0].id;
  await sql(`insert into public.campaign_days (user_id, campaign_id, week, weekday, workout_id) values ($1, $2, 1, $3, $4)`, [me.id, c, weekday(today), w]);
  return w;
}
const items = (w: string) => sql<{ name: string }>(
  `select e.name from public.workout_items i join public.exercises e on e.id = i.exercise_id where i.workout_id = $1 order by i.position`, [w]);

test('Workouts: type to find an exercise for a row and to add one, by mouse and by keyboard', async ({ page }) => {
  const me = await register(page, 'Picker Pia');
  const w = await seed(me);
  await page.goto('/planner/library/workouts');

  // The row shows its current choice; there is no 240-item drop-down.
  const row1 = page.getByRole('combobox', { name: 'Exercise 1', exact: true });
  await expect(row1).toHaveValue('Barbell Bench Press');
  await expect(page.getByRole('combobox', { name: 'Exercise 2', exact: true })).toHaveValue('♥ Rowing Machine');
  await expect(page.locator('select[aria-label^="Exercise "]')).toHaveCount(0);

  // Type to find, then click.
  await row1.click();
  await expect(row1).toHaveAttribute('aria-expanded', 'true');
  await row1.fill('curl barbell');
  await expect(page.getByRole('listbox').getByRole('option', { name: 'Barbell Curl', exact: true })).toBeVisible();
  await expect(page.getByRole('listbox').getByRole('option', { name: 'Barbell Bench Press', exact: true })).toHaveCount(0);
  await page.getByRole('listbox').getByRole('option', { name: 'Barbell Curl', exact: true }).click();
  await expect.poll(async () => (await items(w)).map((x) => x.name), { timeout: 20000 }).toEqual(['Barbell Curl', 'Rowing Machine']);
  await expect(row1).toHaveValue('Barbell Curl');

  // Escape closes the list and keeps the choice.
  await row1.click();
  await row1.fill('zzzz');
  await expect(page.getByText('No exercise matches.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(row1).toHaveValue('Barbell Curl');

  // Keyboard: type, arrow down, Enter adds a row at the end.
  const add = page.getByRole('combobox', { name: 'Add an exercise to this workout' });
  await expect(add).toHaveAttribute('placeholder', 'Add exercise…');
  await add.click();
  await add.fill('dumbbell curl');
  await page.keyboard.press('ArrowDown');
  const chosen = await page.getByRole('listbox').getByRole('option', { selected: true }).innerText();
  expect(chosen).toContain('Dumbbell');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await items(w)).length, { timeout: 20000 }).toBe(3);
  expect((await items(w))[2].name).toBe(chosen);
  await expect(add).toHaveValue('');
});

test('Active: a day swaps a lift only for a lift and cardio only for cardio, by keyboard', async ({ page }) => {
  const me = await register(page, 'Picker Pat');
  await seed(me);
  await page.goto('/planner/active');
  await page.getByRole('button', { name: /Mixed Day/ }).click();

  const lift = page.getByRole('combobox', { name: 'Exercise 1 for this day' });
  const cardio = page.getByRole('combobox', { name: 'Exercise 2 for this day' });
  await expect(lift).toHaveValue('Barbell Bench Press');
  await expect(cardio).toHaveValue('♥ Rowing Machine');

  // The lift's list holds lifts only: no heart, and the cardio exercise is not offered.
  await lift.click();
  await expect(page.getByRole('listbox').getByRole('option', { name: 'Barbell Curl', exact: true })).toBeVisible();
  await expect(page.getByRole('listbox').getByRole('option', { name: /♥/ })).toHaveCount(0);
  await lift.fill('rowing');
  await expect(page.getByText('No exercise matches.')).toBeVisible();
  await page.keyboard.press('Escape');

  // The cardio row's list holds cardio only.
  await cardio.click();
  await expect(page.getByRole('listbox').getByRole('option', { name: '♥ Rowing Machine', exact: true })).toBeVisible();
  await expect(page.getByRole('listbox')).toBeVisible();
  const names = await page.getByRole('listbox').getByRole('option').allInnerTexts();
  expect(names.length).toBeGreaterThan(1);
  expect(names.every((n) => n.startsWith('♥ '))).toBe(true);
  await cardio.fill('barbell');
  await expect(page.getByText('No exercise matches.')).toBeVisible();
  await page.keyboard.press('Escape');

  // Keyboard choice for this day only.
  await lift.click();
  await lift.fill('barbell curl');
  await page.keyboard.press('Enter');
  await expect(lift).toHaveValue('Barbell Curl');
  await expect(page.getByText('library: Barbell Bench Press')).toBeVisible();
  await expect.poll(async () => (await sql<{ name: string }>(
    `select e.name from public.campaign_day_overrides o join public.exercises e on e.id = o.exercise_id where o.user_id = $1`, [me.id]))[0]?.name, { timeout: 20000 }).toBe('Barbell Curl');
});

test('the exercise panel picks an exercise by typing', async ({ page }) => {
  const me = await register(page, 'Picker Pam');
  await seed(me);
  await page.goto('/planner/library/workouts');
  const panel = page.getByRole('combobox', { name: 'Exercise shown in this panel' });
  await expect(panel).toHaveValue('');
  await panel.click();
  await panel.fill('goblet');
  await page.keyboard.press('Enter');
  await expect(panel).toHaveValue(/Goblet/);
  await expect(page.getByLabel('Exercise panel').locator('.big-name')).toContainText('Goblet');
  // Arrow keys alone also choose, and the search finds a name with words in any order.
  await panel.click();
  await panel.fill('machine rowing');
  await expect(page.getByRole('listbox').getByRole('option', { name: '♥ Rowing Machine', exact: true })).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(panel).toHaveValue('♥ Rowing Machine');
  await expect(page.getByLabel('Exercise panel').locator('.big-name')).toContainText('Rowing Machine');
});
