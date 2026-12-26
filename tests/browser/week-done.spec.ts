// Home's week shows each workout on the day it was done (Nate, 25 Dec 2026):
// one planned for another day, and one off the plan if anything was logged.
import { expect, test } from '@playwright/test';
import { mondayOf, trainingDay, weekday } from '../../src/rules/days';
import { register, sql } from './helpers';

const LABEL = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

test('a workout done on another day shows on the day it was done', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const email = await register(page, 'Moved Mia');
  const p = (await sql<{ id: string; time_zone: string }>('select id, time_zone from public.profiles where email = $1', [email]))[0];
  const today = trainingDay(new Date(), p.time_zone);
  const now = weekday(today);
  const other = now === 1 ? 2 : 1;
  const id = async (text: string, params: unknown[]) => (await sql<{ id: string }>(`${text} returning id`, params))[0].id;
  const bench = (await sql<{ id: string }>(`select id from public.exercises where user_id = $1 and name = 'Barbell Bench Press'`, [p.id]))[0].id;
  const c = await id(`insert into public.campaigns (user_id, name, start_date, week_count, status) values ($1, 'Moved Block', $2, 1, 'active')`, [p.id, mondayOf(today)]);
  const planned = async (name: string, day: number) => {
    const w = await id(`insert into public.workouts (user_id, name) values ($1, $2)`, [p.id, name]);
    await sql(`insert into public.workout_items (user_id, workout_id, position, exercise_id, sets, reps) values ($1, $2, 0, $3, 3, 8)`, [p.id, w, bench]);
    return id(`insert into public.campaign_days (user_id, campaign_id, week, weekday, workout_id) values ($1, $2, 1, $3, $4)`, [p.id, c, day, w]);
  };
  await planned('Pull Day', now);
  const pushDay = await planned('Push Day', other);
  // Finished today: Push Day (planned for the other day), and two off the plan, one with a set and one whose only set was deleted.
  const done = async (name: string, day: string | null, deleted: boolean) => {
    const s = await id(`insert into public.sessions (user_id, local_date, source_kind, campaign_day_id, workout_name, started_at, ended_at, status, finish_reason)
      values ($1, $2, $3, $4, $5, now(), now(), 'finished', 'user')`, [p.id, today, day ? 'campaign_day' : 'ad_hoc', day, name]);
    const b = await id(`insert into public.session_blocks (user_id, session_id, position, time_budget_seconds) values ($1, $2, 0, 600)`, [p.id, s]);
    const e = await id(`insert into public.session_exercises (user_id, session_id, block_id, exercise_id, exercise_name_then, planned_set_types, planned_reps, planned_rest_seconds, work_seconds, state)
      values ($1, $2, $3, $4, 'Barbell Bench Press', '{working}', 8, 90, 45, 'done')`, [p.id, s, b, bench]);
    await sql(`insert into public.set_logs (user_id, session_exercise_id, set_number, weight_lb, entered_value, entered_unit, reps, logged_at, deleted_at)
      values ($1, $2, 1, 100, 100, 'lb', 8, now(), $3)`, [p.id, e, deleted ? new Date() : null]);
  };
  await done('Push Day', pushDay, false);
  await done('Extra Arms', null, false);
  await done('Empty Lift', null, true);
  await page.reload();

  const days = page.getByRole('group', { name: /This week/ }).locator('.wk-day');
  const items = days.nth(now - 1).locator('.wk-item');
  await expect(items).toHaveText(['Push DayDone', 'Extra ArmsDone', 'Pull DayToday']);
  await expect(days.nth(other - 1).locator('.wk-item')).toHaveText([`Push DayDone ${LABEL[now - 1]}`]);
  await expect(page.getByText('Empty Lift')).toHaveCount(0);
});
