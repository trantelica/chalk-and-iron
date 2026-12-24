// In a real browser against Supabase's local version: after an edit the planner
// reads only the lists the edit can touch (src/lib/planner-reads.ts), and what
// it shows is still right: a campaign day given another workout loses its
// overrides, a change made elsewhere arrives, and so does an accepted card.
import { expect, test, type Page } from '@playwright/test';
import { mondayOf, trainingDay } from '../../src/rules/days';
import { profileRow, register, sql } from './helpers';

async function seed(page: Page, name: string) {
  const me = await profileRow(await register(page, name)) as { id: string; time_zone: string };
  const one = async (text: string, params: unknown[]) => (await sql<{ id: string }>(text, params))[0].id;
  const bench = await one(`select id from public.exercises where user_id = $1 and name = 'Barbell Bench Press'`, [me.id]);
  const push = await one(`insert into public.workouts (user_id, name) values ($1, 'Push Day') returning id`, [me.id]);
  const pull = await one(`insert into public.workouts (user_id, name) values ($1, 'Pull Day') returning id`, [me.id]);
  const item = await one(`insert into public.workout_items (user_id, workout_id, position, exercise_id, sets, reps) values ($1, $2, 0, $3, 3, 8) returning id`, [me.id, push, bench]);
  const c = await one(`insert into public.campaigns (user_id, name, start_date, week_count, status) values ($1, 'Test Block', $2, 2, 'active') returning id`,
    [me.id, mondayOf(trainingDay(new Date(), me.time_zone))]);
  const day = await one(`insert into public.campaign_days (user_id, campaign_id, week, weekday, workout_id) values ($1, $2, 1, 1, $3) returning id`, [me.id, c, push]);
  await sql(`insert into public.campaign_day_overrides (user_id, campaign_day_id, workout_id, workout_item_id, sets, reps) values ($1, $2, $3, $4, 5, 12)`, [me.id, day, push, item]);
  return { me: me.id, bench, push, pull, item };
}
/** The tables read from now on. */
function readsOf(page: Page) {
  const got: string[] = [];
  page.on('request', (r) => {
    const m = /\/rest\/v1\/([a-z_]+)\?/.exec(r.url());
    if (m && r.method() === 'GET') got.push(m[1]);
  });
  return got;
}

test('changing one number reads that list, not the whole library; a phone change arrives within a minute of edits', async ({ page }) => {
  const s = await seed(page, 'Reads Rita');
  await page.goto('/planner/library/workouts');
  await page.getByLabel('Workout', { exact: true }).selectOption({ label: 'Push Day' });
  const reps = page.getByLabel('Reps of row 1');
  await expect(reps).toHaveValue('8');
  await page.waitForLoadState('networkidle');

  const reads = readsOf(page);
  await reps.fill('9');
  await reps.press('Enter');
  await expect(reps).toHaveClass(/is-saved/);
  expect((await sql(`select reps from public.workout_items where id = $1`, [s.item]))[0]).toEqual({ reps: 9 });
  await page.waitForLoadState('networkidle');
  expect([...reads].sort()).toEqual(['campaign_day_overrides', 'workout_items']);

  // A workout made elsewhere appears after the first edit more than a minute later.
  await sql(`insert into public.workouts (user_id, name) values ($1, 'Made Elsewhere')`, [s.me]);
  await page.clock.setSystemTime(new Date(Date.now() + 61_000));
  await reps.fill('10');
  await reps.press('Enter');
  await expect(page.getByLabel('Workout', { exact: true }).locator('option', { hasText: 'Made Elsewhere' })).toHaveCount(1);
  await expect(reps).toHaveValue('10');
});

test("a campaign day given another workout loses its overrides on Active, with no page reload", async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  const s = await seed(page, 'Reads Omar');
  await page.goto('/planner/active');
  await page.getByRole('navigation', { name: 'Planner' }).getByRole('link', { name: 'Library' }).click();
  await page.getByRole('navigation', { name: 'Library' }).getByRole('link', { name: 'Campaigns' }).click();
  const monday = page.getByLabel('Week 1 Mon');
  const saved = async (w: string) => expect.poll(async () => (await sql(`select workout_id from public.campaign_days where user_id = $1`, [s.me]))[0]).toEqual({ workout_id: w });
  await monday.selectOption({ label: 'Pull Day' });
  await saved(s.pull);
  await expect(monday).toHaveValue(s.pull);
  await monday.selectOption({ label: 'Push Day' });
  await saved(s.push);
  await expect(monday).toHaveValue(s.push);
  await page.getByRole('navigation', { name: 'Planner' }).getByRole('link', { name: 'Active' }).click();
  // The library's own numbers, not the 5 sets of 12 the day had before.
  await expect(page.getByLabel('Sets of row 1 this day')).toHaveValue('3');
  await expect(page.getByLabel('Reps of row 1 this day')).toHaveValue('8');
});

test('a card accepted in the planner shows in the library at once', async ({ page }) => {
  const s = await seed(page, 'Reads Cora');
  const version = (await sql<{ version: number }>(`select version from public.exercises where id = $1`, [s.bench]))[0].version;
  const [card] = await sql<{ id: string }>(`insert into public.proposals (user_id, source, kind, applies_to, summary_lines, payload)
    values ($1, 'ChatGPT', 'exercise', 'library', $2, $3) returning id`, [s.me, ['Barbell Bench Press: rest 75 seconds'], JSON.stringify({ exercise_id: s.bench, rest_seconds: 75 })]);
  await sql(`insert into public.proposal_targets (user_id, proposal_id, record_kind, record_id, version_seen) values ($1, $2, 'exercises', $3, $4)`, [s.me, card.id, s.bench, version]);
  await page.goto('/planner/library/exercises');
  await expect(page.getByLabel('Rest seconds of Barbell Bench Press')).not.toHaveValue('75');
  await page.getByRole('navigation', { name: 'Planner' }).getByRole('link', { name: /Input from Coach/ }).click();
  await page.getByRole('button', { name: 'Accept' }).click();
  await expect.poll(async () => (await sql(`select rest_seconds from public.exercises where id = $1`, [s.bench]))[0]).toEqual({ rest_seconds: 75 });
  await page.getByRole('navigation', { name: 'Planner' }).getByRole('link', { name: 'Library' }).click();
  await expect(page.getByLabel('Rest seconds of Barbell Bench Press')).toHaveValue('75');
});
