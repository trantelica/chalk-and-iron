// The feature introduction's screens (fix-order item 7b; spec Section 5,
// "Feature introduction: the tour and tips"; spec Section 8) in a real browser
// against Supabase's local version: the tour on Home and on the workout screen,
// a tip, Got it, Show the tour again, the Tips switch, and a card dismissed
// with no signal. The rules themselves are in tests/rules/intro.test.ts. How
// the cards look and feel on an iPhone stays on the checklist in docs/SETUP.md
// (step CQ).
import { expect, test, type Page } from '@playwright/test';
import { profileRow, register, sql } from './helpers';

test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return;
  console.log(`--- ${info.title}\n` + (await page.locator('body').innerText({ timeout: 2000 }).catch(() => 'no screen')).slice(0, 1500));
});

const idOf = async (email: string) => (await profileRow(email)).id as string;
const tour = (page: Page) => page.getByRole('note', { name: 'Tour' });
const tip = (page: Page) => page.getByRole('note', { name: 'Tip' });
const progress = async (id: string, item: string) =>
  (await sql<{ shown_count: number; done_at: string | null; used_at: string | null; replay_at: string | null }>(
    `select shown_count, done_at, used_at, replay_at from public.intro_progress where user_id = $1 and item = $2`, [id, item]))[0];

/** Get set up closed ("Hide"), so Home may show its tour. */
const closeSetup = (id: string) => sql(`update public.profiles set setup_done = array['dismissed'] where id = $1`, [id]);
/** Both tour parts already seen, so only tips are left. */
const tourSeen = (id: string) => sql(
  `insert into public.intro_progress (user_id, item, done_at) values ($1, 'tour_home', now() - interval '3 days'), ($1, 'tour_workout', now() - interval '3 days')`, [id]);
/** Finished workouts with a set logged, on earlier days. */
async function finishedWorkouts(id: string, count: number) {
  const curl = (await sql<{ id: string }>(`select id from public.exercises where user_id = $1 and name = 'Barbell Curl'`, [id]))[0].id;
  for (let i = 1; i <= count; i++) {
    const s = (await sql<{ id: string }>(
      `insert into public.sessions (user_id, local_date, source_kind, workout_name, started_at, ended_at, status, finish_reason)
       values ($1, current_date - $2::int, 'ad_hoc', 'Past Lift', now() - make_interval(days => $2::int, hours => 2), now() - make_interval(days => $2::int, hours => 1), 'finished', 'user') returning id`, [id, i]))[0].id;
    const b = (await sql<{ id: string }>(`insert into public.session_blocks (user_id, session_id, position, time_budget_seconds) values ($1, $2, 0, 300) returning id`, [id, s]))[0].id;
    const se = (await sql<{ id: string }>(
      `insert into public.session_exercises (user_id, session_id, block_id, exercise_id, exercise_name_then, planned_set_types, planned_reps, planned_rest_seconds, work_seconds, state)
       values ($1, $2, $3, $4, 'Barbell Curl', '{working}', 8, 90, 45, 'done') returning id`, [id, s, b, curl]))[0].id;
    await sql(`insert into public.set_logs (user_id, session_exercise_id, set_number, weight_lb, entered_value, entered_unit, reps, logged_at) values ($1, $2, 1, 50, 50, 'lb', 8, now() - make_interval(days => $3::int))`, [id, se, i]);
  }
}
/** A person ready for tips: tours seen, Get set up closed, two workouts finished. */
async function readyForTips(page: Page, name: string) {
  const email = await register(page, name);
  const id = await idOf(email);
  await tourSeen(id);
  await closeSetup(id);
  await finishedWorkouts(id, 2);
  return id;
}
/** An ad-hoc workout of one exercise, started and waiting on Start exercise. */
async function startCurl(page: Page) {
  await page.goto('/app/workout');
  await page.getByRole('button', { name: /^Ad-hoc workout/ }).click();
  await page.getByLabel('Search your library').fill('Barbell Curl');
  await page.getByRole('button', { name: /^Barbell Curl/ }).first().click();
  await page.getByRole('button', { name: 'Start workout' }).click();
  await expect(page.getByRole('heading', { name: 'Barbell Curl' })).toBeVisible({ timeout: 15000 });
}
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight);
const layout = (page: Page) => page.evaluate(() => {
  const r = (sel: string) => { const b = document.querySelector(sel)!.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height)]; };
  return { sets: r('.sets'), log: r('#log-btn'), page: document.documentElement.scrollHeight };
});

test('the Home tour plays once Get set up is closed: three cards with no coach, Done ends it for good', async ({ page }) => {
  const email = await register(page, 'Tour Tia');
  const id = await idOf(email);
  // While Get set up is open, there is no tour.
  await expect(page.getByRole('region', { name: 'Get set up' })).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(tour(page)).toHaveCount(0);

  await closeSetup(id);
  await page.goto('/app');
  await expect(tour(page)).toContainText("Your workout for today shows here. Tap Start when you're at the gym.");
  await expect(tour(page)).toContainText('1 of 3');
  // The card is wholly on the screen, with its arrow, and the screen has not moved sideways.
  const box = (await tour(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await tour(page).getByRole('button', { name: 'Next' }).click();
  await expect(tour(page)).toContainText('Not on the plan today? Start any other workout here.');
  await tour(page).getByRole('button', { name: 'Next' }).click();
  // No coach is connected, so the Input from Coach card is left out.
  await expect(tour(page)).toContainText('Change the look, alerts and more in Settings. This tour is there too.');
  await expect(tour(page)).toContainText('3 of 3');
  await tour(page).getByRole('button', { name: 'Done' }).click();
  await expect(tour(page)).toHaveCount(0);
  await expect.poll(async () => (await progress(id, 'tour_home'))?.done_at ?? null).not.toBeNull();

  await page.reload();
  await expect(page.getByRole('region', { name: 'Today' })).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(tour(page)).toHaveCount(0);
});

test('Skip tour ends part 1; Show the tour again in Settings plays it on the next Home visit', async ({ page }) => {
  const email = await register(page, 'Replay Ray');
  const id = await idOf(email);
  await closeSetup(id);
  await page.goto('/app');
  await expect(tour(page)).toBeVisible();
  await tour(page).getByRole('button', { name: 'Skip tour' }).click();
  await expect(tour(page)).toHaveCount(0);
  await expect.poll(async () => (await progress(id, 'tour_home'))?.done_at ?? null).not.toBeNull();
  await page.reload();
  await expect(page.getByRole('region', { name: 'Today' })).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(tour(page)).toHaveCount(0);

  // Settings > Getting started > Show the tour again.
  await page.goto('/app/settings');
  await expect(page.getByRole('heading', { name: 'Getting started' })).toBeVisible();
  await page.getByRole('button', { name: 'Show the tour again' }).click();
  await expect(page.getByText('The tour will play on your next Home visit')).toBeVisible();
  await expect.poll(async () => ((await progress(id, 'tour_home'))?.replay_at ?? null) !== null && ((await progress(id, 'tour_workout'))?.replay_at ?? null) !== null).toBe(true);
  await page.goto('/app');
  await expect(tour(page)).toContainText('1 of 3');
  await expect(tour(page)).toContainText("Your workout for today shows here.");
});

test('Settings > Getting started: the planner address with Copy, and every tip in one list', async ({ page }) => {
  await register(page, 'Settings Sol');
  await page.goto('/app/settings');
  await expect(page.getByRole('heading', { name: 'Getting started' })).toBeVisible();
  await expect(page.getByLabel('Address to open on a computer')).toHaveText('https://chalkandiron.vercel.app/planner');
  await expect(page.getByRole('button', { name: 'Copy' })).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Show tips' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText('Machine taken? Swap trades this exercise for another, today only.')).toBeVisible();
  await expect(page.getByText('Walked, ran or biked? Tap Log cardio to keep it with your workouts.')).toBeVisible();
});

test('the workout tour plays in the first workout, fits one screen, and its controls still work', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 759 });
  const email = await register(page, 'Tour Tom');
  const id = await idOf(email);
  await startCurl(page);

  await expect(tour(page)).toContainText('Set the weight and reps, then tap Log set.');
  await expect(tour(page)).toContainText('1 of 3');
  // The card floats over the screen: nothing scrolls, and nothing moves or shrinks when it goes away.
  expect(await fits(page)).toBe(true);
  const withCard = await layout(page);
  await tour(page).getByRole('button', { name: 'Next' }).click();
  await expect(tour(page)).toContainText("After each set, your rest counts down here. Ready early? Just log your next set.");
  expect(await fits(page)).toBe(true);
  await tour(page).getByRole('button', { name: 'Next' }).click();
  await expect(tour(page)).toContainText('Pull down Workout to see the whole workout, skip an exercise or change the order.');
  await tour(page).getByRole('button', { name: 'Done' }).click();
  await expect(tour(page)).toHaveCount(0);
  expect(await layout(page)).toEqual(withCard);
  await expect.poll(async () => (await progress(id, 'tour_workout'))?.done_at ?? null).not.toBeNull();

  // Done for good: a second workout does not bring it back.
  await page.getByRole('button', { name: 'Start exercise' }).click();
  await page.getByLabel('Weight in lb').fill('50');
  await page.getByRole('button', { name: 'Log set' }).click();
  await page.waitForTimeout(500);
  await expect(tour(page)).toHaveCount(0);
});

test('with the tour card up, the screen behind it still works; logging a set ends the card without marking it done', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 759 });
  const email = await register(page, 'Behind Bea');
  const id = await idOf(email);
  await startCurl(page);
  await expect(tour(page)).toBeVisible();
  await page.getByRole('button', { name: 'Start exercise' }).click();
  await expect(tour(page)).toBeVisible();
  await page.getByLabel('Weight in lb').fill('55');
  await page.getByRole('button', { name: 'Log set' }).click();
  await expect(page.getByText('Saved to your account')).toBeVisible({ timeout: 30000 });
  await expect(tour(page)).toHaveCount(0);
  // Leaving mid-tour records nothing.
  expect(await progress(id, 'tour_workout')).toBeUndefined();
});

test('a tip shows once two workouts are finished; Got it stops it for good and the planner tip still waits', async ({ page }) => {
  const id = await readyForTips(page, 'Tip Tess');
  await page.goto('/app');
  await expect(tip(page)).toContainText('Tell Chalk and Iron what your gym has');
  await expect(tip(page).getByRole('link', { name: 'Open my coach' })).toBeVisible();
  await expect.poll(async () => (await progress(id, 'gym_setup'))?.shown_count).toBe(1);
  // Only one tip a visit, and one a day.
  await page.reload();
  await expect(page.getByRole('region', { name: 'Today' })).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(tip(page)).toHaveCount(0);
  expect((await progress(id, 'gym_setup'))?.shown_count).toBe(1);

  // A new day: the tip is back until Got it.
  await sql(`update public.intro_progress set last_shown_at = now() - interval '2 days' where user_id = $1 and item = 'gym_setup'`, [id]);
  await page.reload();
  await expect(tip(page)).toContainText('Tell Chalk and Iron what your gym has');
  await tip(page).getByRole('button', { name: 'Got it' }).click();
  await expect(tip(page)).toHaveCount(0);
  await expect.poll(async () => (await progress(id, 'gym_setup'))?.done_at ?? null).not.toBeNull();
  await sql(`update public.intro_progress set last_shown_at = now() - interval '2 days' where user_id = $1`, [id]);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Today' })).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(tip(page)).toHaveCount(0);
});

test('no tip before two workouts are finished', async ({ page }) => {
  const email = await register(page, 'Early Eli');
  const id = await idOf(email);
  await tourSeen(id);
  await closeSetup(id);
  await finishedWorkouts(id, 1);
  await sql(`update public.profiles set created_at = now() - interval '30 days' where id = $1`, [id]);
  await page.goto('/app');
  await expect(page.getByRole('region', { name: 'Today' })).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(tip(page)).toHaveCount(0);
});

test('the planner tip and the coach tip each have Use it on a computer, with the address to open', async ({ page }) => {
  const id = await readyForTips(page, 'Computer Cy');
  await sql(`update public.profiles set created_at = now() - interval '8 days' where id = $1`, [id]);
  // The gym tip comes first; with it done, the planner tip is next.
  await sql(`insert into public.intro_progress (user_id, item, done_at) values ($1, 'gym_setup', now())`, [id]);
  await page.goto('/app');
  await expect(tip(page)).toContainText('On a computer, the planner builds workouts and campaigns and shows your history.');
  await tip(page).getByRole('button', { name: 'Use it on a computer' }).click();
  await expect(tip(page).getByLabel('Address to open on a computer')).toHaveText('https://chalkandiron.vercel.app/planner');
  await tip(page).getByRole('button', { name: 'Got it' }).click();
  await expect(tip(page)).toHaveCount(0);
  await expect.poll(async () => (await progress(id, 'planner'))?.done_at ?? null).not.toBeNull();

  // The coach tip's button carries the Coach setup address.
  await sql(`update public.intro_progress set last_shown_at = now() - interval '2 days' where user_id = $1`, [id]);
  await page.reload();
  await expect(tip(page)).toContainText('A coach in ChatGPT or Claude can plan your workouts. Set it up on a computer.');
  await tip(page).getByRole('button', { name: 'Use it on a computer' }).click();
  await expect(tip(page).getByLabel('Address to open on a computer')).toHaveText('https://chalkandiron.vercel.app/planner/coach-setup');
});

test('the Tips switch saves to the account and stops tips, but not the tour', async ({ page }) => {
  const id = await readyForTips(page, 'Switch Sue');
  await page.goto('/app/settings');
  const sw = page.getByRole('switch', { name: 'Show tips' });
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  await expect.poll(async () => (await sql<{ tips_on: boolean }>(`select tips_on from public.profiles where id = $1`, [id]))[0].tips_on).toBe(false);

  // With tips off, no tip shows, even though one is due.
  await page.goto('/app');
  await expect(page.getByRole('region', { name: 'Today' })).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(tip(page)).toHaveCount(0);
  expect(await progress(id, 'gym_setup')).toBeUndefined();

  // The tour is unaffected: asked for again, it plays.
  await sql(`update public.intro_progress set done_at = now() - interval '3 days', replay_at = now() where user_id = $1 and item = 'tour_home'`, [id]);
  await page.reload();
  await expect(tour(page)).toContainText('1 of 3');
  await tour(page).getByRole('button', { name: 'Skip tour' }).click();
  await expect.poll(async () => (await sql<{ ok: boolean }>(`select done_at > replay_at as ok from public.intro_progress where user_id = $1 and item = 'tour_home'`, [id]))[0].ok).toBe(true);

  // Back on: the tip is due again.
  await page.goto('/app/settings');
  await page.getByRole('switch', { name: 'Show tips' }).click();
  await expect(page.getByRole('switch', { name: 'Show tips' })).toHaveAttribute('aria-checked', 'true');
  await expect.poll(async () => (await sql<{ tips_on: boolean }>(`select tips_on from public.profiles where id = $1`, [id]))[0].tips_on).toBe(true);
  await page.goto('/app');
  await expect(tip(page)).toContainText('Tell Chalk and Iron what your gym has');
});

test('a workout tip fits one screen and its buttons still work', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 759 });
  const id = await readyForTips(page, 'Fit Fay');
  await startCurl(page);
  await expect(tip(page)).toContainText('Tap a set to make it a warm-up.');
  expect(await fits(page)).toBe(true);
  const withCard = await layout(page);
  await expect.poll(async () => (await progress(id, 'set_details'))?.shown_count).toBe(1);
  // The screen behind the card works.
  await page.getByRole('button', { name: 'Start exercise' }).click();
  await expect(page.getByRole('button', { name: 'Log set' })).toBeVisible();
  // Got it ends the card and moves nothing.
  await tip(page).getByRole('button', { name: 'Got it' }).click();
  await expect(tip(page)).toHaveCount(0);
  expect(await fits(page)).toBe(true);
  await expect.poll(async () => (await progress(id, 'set_details'))?.done_at ?? null).not.toBeNull();
  expect((await layout(page)).sets).toEqual(withCard.sets);
});

test('opening set details counts as using it: its tip never shows', async ({ page }) => {
  const id = await readyForTips(page, 'Used Una');
  await page.goto('/app/workout');
  await page.getByRole('button', { name: /^Ad-hoc workout/ }).click();
  await page.getByLabel('Search your library').fill('Barbell Curl');
  await page.getByRole('button', { name: /^Barbell Curl/ }).first().click();
  await page.getByRole('button', { name: 'Start workout' }).click();
  await expect(page.getByRole('heading', { name: 'Barbell Curl' })).toBeVisible({ timeout: 15000 });
  await expect(tip(page)).toContainText('Tap a set to make it a warm-up.');
  await page.getByRole('button', { name: 'Set 1 details' }).click();
  await expect(tip(page)).toHaveCount(0);
  await expect.poll(async () => (await progress(id, 'set_details'))?.used_at ?? null).not.toBeNull();
});

test('a tip dismissed with no signal stays dismissed, and the account hears of it when the connection returns', async ({ page, context }) => {
  const id = await readyForTips(page, 'Offline Ola');
  // The workout screen turns on the service worker; later pages go through it, and Home is kept.
  await page.goto('/app/workout');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.goto('/app');
  await expect(tip(page)).toContainText('Tell Chalk and Iron what your gym has');
  await expect.poll(() => page.evaluate(async () => !!(await (await caches.open('ci-app-v3')).match('/app'))), { timeout: 15000 }).toBe(true);

  await context.setOffline(true);
  await tip(page).getByRole('button', { name: 'Got it' }).click();
  await expect(tip(page)).toHaveCount(0);
  expect((await progress(id, 'gym_setup'))?.done_at ?? null).toBeNull();

  // The page comes back from the phone's kept copy, which is older: the tip does not return.
  await page.goto('/app');
  await expect(page.getByRole('region', { name: 'Today' })).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(1000);
  await expect(tip(page)).toHaveCount(0);

  // The connection returns: the account has it.
  await context.setOffline(false);
  await expect.poll(async () => (await progress(id, 'gym_setup'))?.done_at ?? null, { timeout: 30000 }).not.toBeNull();
});

test('Show tips turned off reaches the phone at once: the workout screen opened from its kept copy shows no tip', async ({ page, context }) => {
  const email = await register(page, 'Kept Kai');
  const id = await idOf(email);
  // Home's tour still waits, so Home plays the tour rather than a tip: no tip has shown today.
  await sql(`insert into public.intro_progress (user_id, item, done_at) values ($1, 'tour_workout', now() - interval '3 days')`, [id]);
  await closeSetup(id);
  await finishedWorkouts(id, 2);
  const kept = (path: string) => page.evaluate(async (p) => !!(await (await caches.open('ci-app-v3')).match(p)), path);

  // Home keeps the phone's own copy of the facts; then the workout screen is kept, later, with tips on.
  await page.goto('/app/workout');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.goto('/app');
  await expect(tour(page)).toContainText('1 of');
  await page.goto('/app/workout');
  await expect(page.getByRole('button', { name: /^Ad-hoc workout/ })).toBeVisible();
  await expect.poll(() => kept('/app/workout'), { timeout: 15000 }).toBe(true);

  // Tips off, and the app closed without visiting Home.
  await page.goto('/app/settings');
  await page.getByRole('switch', { name: 'Show tips' }).click();
  await expect(page.getByRole('switch', { name: 'Show tips' })).toHaveAttribute('aria-checked', 'false');
  await expect.poll(async () => (await sql<{ tips_on: boolean }>(`select tips_on from public.profiles where id = $1`, [id]))[0].tips_on).toBe(false);
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null')?.tipsOn, `ci2:${id}:intro`)).toBe(false);

  // No signal: the workout screen opens from its kept copy, which still says tips are on. No tip shows.
  await context.setOffline(true);
  await startCurl(page);
  await page.waitForTimeout(1500);
  await expect(tip(page)).toHaveCount(0);
  await context.setOffline(false);
});

test('the planner opens, counts as used, and shows a planner tip beside its control', async ({ page }) => {
  const id = await readyForTips(page, 'Planner Pip');
  await page.goto('/planner/active');
  await expect(page.getByRole('heading', { name: 'Planner' })).toBeVisible();
  await expect.poll(async () => (await progress(id, 'planner'))?.used_at ?? null).not.toBeNull();
  await expect(tip(page)).toContainText('Tell Chalk and Iron what your gym has');
  const go = tip(page).getByRole('link', { name: 'Set up my gym' });
  await expect(go).toHaveAttribute('href', '/planner/profile');
  await tip(page).getByRole('button', { name: 'Got it' }).click();
  await expect(tip(page)).toHaveCount(0);
  await expect.poll(async () => (await progress(id, 'gym_setup'))?.done_at ?? null).not.toBeNull();
});

test('making a swap counts as using it: the Swap tip does not come back once the swap sheet closes', async ({ page }) => {
  const id = await readyForTips(page, 'Swap Sal');
  // Only one tip a visit: the set-details tip is already done, so the Swap tip is the one that can show.
  await sql(`insert into public.intro_progress (user_id, item, done_at) values ($1, 'set_details', now())`, [id]);
  await page.goto('/app/workout');
  await page.getByRole('button', { name: /^Ad-hoc workout/ }).click();
  for (const name of ['Barbell Curl', 'Barbell Bench Press']) {
    await page.getByLabel('Search your library').fill(name);
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).first().click();
  }
  await page.getByRole('button', { name: 'Start workout' }).click();
  await expect(page.getByRole('heading', { name: 'Barbell Curl' })).toBeVisible({ timeout: 15000 });
  // Skip the curl in the tray; the Swap tip shows right after.
  await page.getByRole('button', { name: 'Pull down the full workout' }).click();
  await page.locator('.tray-block').filter({ hasText: 'Barbell Curl' }).getByRole('button', { name: 'Skip', exact: true }).click();
  await page.getByRole('button', { name: /^Barbell Bench Press/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Barbell Bench Press' })).toBeVisible();
  await expect(tip(page)).toContainText('Machine taken? Swap trades this exercise');
  await page.getByRole('button', { name: 'Swap', exact: true }).click();
  await page.locator('.sheet .btn.opt:not([disabled])').first().click();
  await expect(page.getByRole('heading', { name: 'Barbell Bench Press' })).toHaveCount(0);
  await page.waitForTimeout(1000);
  await expect(tip(page)).toHaveCount(0);
  await expect.poll(async () => (await progress(id, 'swap'))?.used_at ?? null).not.toBeNull();
});
