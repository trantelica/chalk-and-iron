// Step BL fixes (Nate, 4 Dec), in a real browser against Supabase's local
// version: an opaque Menu, readable cardio boxes, no red flag on a cardio
// exercise's muscle group, the Home line while a workout runs, a finished
// campaign editable in the Library, and "New…" in the exercise pickers.
import { expect, test } from '@playwright/test';
import { register, sql } from './helpers';

const me = async (email: string) => (await sql<{ id: string; time_zone: string }>(`select id, time_zone from public.profiles where email = $1`, [email]))[0];
const clear = (c: string | null) => !c || c === 'transparent' || /^rgba\(\s*\d+,\s*\d+,\s*\d+,\s*0\s*\)$/.test(c);

test('the planner Menu and the phone Type box have their own opaque backing in every skin', async ({ page }) => {
  await register(page, 'Opaque Olga');
  await page.goto('/planner/active'); // /planner itself redirects here, which would close a menu opened too soon
  await page.getByRole('button', { name: 'Menu' }).click();
  const menu = page.locator('.menu-list');
  await expect(menu).toBeVisible();
  for (const skin of ['chalk', 'arcade', 'liquid']) {
    await page.evaluate((s) => document.documentElement.setAttribute('data-skin', s), skin);
    const bg = await menu.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(clear(bg), `Menu backing in ${skin} was ${bg}`).toBe(false);
  }
  await page.goto('/app/cardio');
  const type = page.getByLabel('Type');
  for (const skin of ['chalk', 'arcade', 'liquid']) {
    await page.evaluate((s) => document.documentElement.setAttribute('data-skin', s), skin);
    const css = await type.evaluate((el) => { const c = getComputedStyle(el); return { bg: c.backgroundColor, color: c.color, border: c.borderTopColor }; });
    expect(clear(css.bg), `Type box background in ${skin}`).toBe(false);
    expect(css.color, `Type box text in ${skin}`).not.toBe(css.bg);
  }
});

test('a cardio exercise with no muscle group is not flagged, and Home says why Start is hidden while a workout runs', async ({ page }) => {
  const u = await me(await register(page, 'Flag Fay'));
  await page.goto('/planner/library/exercises');
  const run = page.getByLabel('Muscle group of Outdoor Run');
  await expect(run).toHaveValue('');
  await expect(run).not.toHaveClass(/flag/);
  const bench = (await sql<{ id: string }>(`select id from public.exercises where user_id = $1 and name = 'Barbell Bench Press'`, [u.id]))[0].id;
  await sql(`update public.exercises set created_via = 'swap', muscle_group_id = null, focus_id = null where id = $1`, [bench]);
  await page.reload();
  await expect(page.getByLabel('Muscle group of Barbell Bench Press')).toHaveClass(/flag/);

  await page.goto('/app');
  await expect(page.getByText('Finish or discard this workout to start another.')).toHaveCount(0);
  await sql(`insert into public.sessions (user_id, local_date, source_kind, workout_name, started_at, status) values ($1, current_date, 'ad_hoc', 'Quick Push', now(), 'active')`, [u.id]);
  await page.reload();
  await expect(page.getByRole('link', { name: /Resume Quick Push/ })).toBeVisible();
  await expect(page.getByText('Finish or discard this workout to start another.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Start another workout' })).toHaveCount(0);
});

test('a finished campaign can be edited in the Library', async ({ page }) => {
  const u = await me(await register(page, 'Finished Fred'));
  const w = (await sql<{ id: string }>(`insert into public.workouts (user_id, name) values ($1, 'Push Day') returning id`, [u.id]))[0].id;
  const c = (await sql<{ id: string }>(`insert into public.campaigns (user_id, name, start_date, week_count, status) values ($1, 'Old Block', current_date - 30, 2, 'finished') returning id`, [u.id]))[0].id;
  await page.goto('/planner/library/campaigns');
  await expect(page.getByRole('status', { name: 'Campaign status' })).toContainText('Finished');
  await expect(page.getByText(/read-only/)).toHaveCount(0);
  const cell = page.getByLabel('Week 1 Tue');
  await expect(cell).toBeEnabled();
  await cell.selectOption({ label: 'Push Day' });
  await expect.poll(async () => Number((await sql<{ n: string }>(`select count(*) n from public.campaign_days where campaign_id = $1 and week = 1 and weekday = 2 and workout_id = $2`, [c, w]))[0].n)).toBe(1);
  await page.locator('select').filter({ has: page.locator('option[value="6"]') }).selectOption('3');
  await expect.poll(async () => (await sql<{ week_count: number; status: string }>(`select week_count, status from public.campaigns where id = $1`, [c]))[0]).toEqual({ week_count: 3, status: 'finished' });
});

test('New… in the exercise pickers makes the term in place and selects it', async ({ page }) => {
  const u = await me(await register(page, 'Vocab Vera'));
  await page.goto('/planner/library/exercises');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const form = page.getByRole('group', { name: 'Add an exercise' });
  await form.getByLabel('Name').fill('Sled Push');
  let answer = 'Sled';
  page.on('dialog', (d) => { void d.accept(answer); });
  await form.getByLabel('Equipment').selectOption({ label: 'New…' });
  await expect(form.getByLabel('Equipment')).toHaveValue(/.+/);
  await expect(form.getByLabel('Equipment').locator('option:checked')).toHaveText('Sled');
  await form.getByLabel('Muscle group').selectOption({ label: 'New…' });
  await expect(form.getByLabel('Muscle group').locator('option:checked')).toHaveText('Sled');
  answer = 'Drive';
  await form.getByLabel('Focus').selectOption({ label: 'New…' });
  await expect(form.getByLabel('Focus').locator('option:checked')).toHaveText('Drive');
  const terms = await sql<{ kind: string; name: string; parent_id: string | null }>(`select kind, name, parent_id from public.vocabulary_terms where user_id = $1 and name in ('Sled', 'Drive') order by kind`, [u.id]);
  expect(terms.map((t) => [t.kind, t.name])).toEqual([['equipment', 'Sled'], ['focus', 'Drive'], ['muscle_group', 'Sled']]);
  expect(terms.find((t) => t.kind === 'focus')!.parent_id).not.toBeNull();
  // The same name again (any capitals) selects the existing term and makes no second one.
  answer = 'sLED';
  await form.getByLabel('Equipment').selectOption({ label: 'New…' });
  await expect(form.getByLabel('Equipment').locator('option:checked')).toHaveText('Sled');
  expect(Number((await sql<{ n: string }>(`select count(*) n from public.vocabulary_terms where user_id = $1 and kind = 'equipment' and lower(name) = 'sled'`, [u.id]))[0].n)).toBe(1);
  await expect(form.getByLabel('Name')).toHaveValue('Sled Push');
  await form.getByRole('button', { name: 'Add to library' }).click();
  await expect.poll(async () => Number((await sql<{ n: string }>(`select count(*) n from public.exercises where user_id = $1 and name = 'Sled Push'`, [u.id]))[0].n)).toBe(1);

  // An archived name is explained, since the picker does not list it.
  await sql(`update public.vocabulary_terms set archived_at = now() where user_id = $1 and kind = 'equipment' and name = 'Sled'`, [u.id]);
  await page.reload();
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByRole('group', { name: 'Add an exercise' }).getByLabel('Equipment').selectOption({ label: 'New…' });
  await expect(page.locator('.error[role=alert]')).toContainText('is archived');
});
