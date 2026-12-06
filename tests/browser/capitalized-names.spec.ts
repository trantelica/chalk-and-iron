// Stage 6D (Nate, 5 Dec): a name a person types is saved with each word
// capitalized: Vocabulary terms, exercises, workouts and campaigns, in the
// planner forms and in the "New…" choice of a picker. Words that already have a
// capital stay as typed; nothing already saved changes.
import { expect, test, type Page } from '@playwright/test';
import { register, sql } from './helpers';

/** Answers the next "type a name" box with this text. */
const answerWith = (page: Page, text: string) => page.once('dialog', (d) => void d.accept(text));
const names = async (table: string, email: string) =>
  (await sql<{ name: string }>(`select t.name from public.${table} t join public.profiles p on p.id = t.user_id where lower(p.email) = lower($1)`, [email])).map((r) => r.name);

test('a typed Vocabulary term, workout and campaign are saved capitalized', async ({ page }) => {
  const email = await register(page, 'Cap Cara');
  await page.goto('/planner/vocabulary');
  answerWith(page, 'resistance band');
  await page.getByRole('button', { name: 'Add equipment value' }).click();
  await expect(page.locator('input[value="Resistance Band"]')).toBeVisible();
  expect(await names('vocabulary_terms', email)).toContain('Resistance Band');

  await page.goto('/planner/library/workouts');
  answerWith(page, 'upper body a');
  await page.getByRole('button', { name: 'New workout' }).click();
  await expect(page.getByLabel('Workout name')).toHaveValue('Upper Body A');
  expect(await names('workouts', email)).toContain('Upper Body A');

  await page.goto('/planner/library/campaigns');
  answerWith(page, 'summer strength block');
  await page.getByRole('button', { name: 'New campaign' }).click();
  await expect(page.getByLabel('Campaign name')).toHaveValue('Summer Strength Block');
  expect(await names('campaigns', email)).toContain('Summer Strength Block');
});

test('a typed exercise, and a "New…" equipment choice in its form, are saved capitalized; mixed-case words stay', async ({ page }) => {
  const email = await register(page, 'Cap Cory');
  await page.goto('/planner/library/exercises');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const form = page.getByRole('group', { name: 'Add an exercise' });
  await form.getByLabel('Name').fill('landmine rdl with ez-bar');
  await form.getByLabel('Muscle group').selectOption({ index: 1 });
  answerWith(page, 'landmine sleeve');
  await form.getByLabel('Equipment').selectOption({ label: 'New…' });
  await expect(form.getByLabel('Equipment')).toContainText('Landmine Sleeve');
  await form.getByRole('button', { name: 'Add to library' }).click();
  await expect.poll(async () => await names('exercises', email)).toContain('Landmine Rdl With Ez-Bar');
  expect(await names('vocabulary_terms', email)).toContain('Landmine Sleeve');

  // A word with a capital is left exactly as typed, and the case-insensitive duplicate check still sees the first one.
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByRole('group', { name: 'Add an exercise' }).getByLabel('Name').fill('landmine RDL with EZ-bar');
  await expect(page.getByRole('group', { name: 'Add an exercise' })).toContainText('already in your library');
  await page.getByRole('group', { name: 'Add an exercise' }).getByLabel('Name').fill('hip thrust RDL EZ-bar');
  await expect(page.getByRole('group', { name: 'Add an exercise' })).not.toContainText('already in your library');
});

test('a name already saved in lowercase is left alone, and a retyped one is seen as the same', async ({ page }) => {
  const email = await register(page, 'Cap Cleo');
  const me = (await sql<{ id: string }>(`select id from public.profiles where lower(email) = lower($1)`, [email]))[0].id;
  await sql(`insert into public.workouts (user_id, name) values ($1, 'old lowercase day')`, [me]);
  await page.goto('/planner/library/workouts');
  await page.reload();
  expect(await names('workouts', email)).toContain('old lowercase day'); // nothing already saved is changed
  await page.goto('/planner/vocabulary');
  answerWith(page, 'barbell');
  await page.getByRole('button', { name: 'Add equipment value' }).click();
  await expect(page.getByText(/"Barbell" is already in this list/)).toBeVisible();
});
