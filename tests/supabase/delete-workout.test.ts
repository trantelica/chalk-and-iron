// Delete workout in the planner's History (Nate, 26 Dec 2026), on Supabase's
// own local version with real sign-ins and row-level security.
import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { deleteWorkout } from '@/lib/delete-workout';
import { breakSuperset, finishSession, logSet, startExercise, startSession, type PlanItem } from '@/rules/session';
import { enqueue, sessionChanges } from '@/rules/sync';
import { registerAccount, sql } from './helpers';

const DAY = 86400000;
const item = (exerciseId: string, name: string, superset?: string): PlanItem => ({
  exerciseId, name, muscle: '', equipment: '', unit: 'lb', assisted: false, loadCount: 1, work: 45, rest: 90, sets: 3, reps: 8, alternates: [], ...(superset ? { superset } : {}),
});

/** One workout as the phone would send it: `lb` for 8 reps on the first exercise. Finished unless told otherwise. */
async function workout(c: SupabaseClient, plan: PlanItem[], day: string, at: number, lb: number, opts: { running?: boolean; broken?: boolean } = {}) {
  let s = startExercise(startSession('Arms', day, plan, at, () => [null, null, null]), at);
  s = logSet(s, { lb, enteredValue: lb, enteredUnit: 'lb', reps: 8 }, {}, at + 1000).session;
  if (plan.length > 1) s = logSet(s, { lb, enteredValue: lb, enteredUnit: 'lb', reps: 8 }, {}, at + 2000).session;
  if (opts.broken) s = breakSuperset(s, s.curBlock, at + 3000);
  if (!opts.running) s = finishSession(s, at + 4000);
  const changes = enqueue([], sessionChanges(null, s), new Set(), at).map(({ id, kind, data }) => ({ id, kind, data }));
  const r = await c.rpc('apply_changes', { p_changes: changes });
  expect(r.error).toBeNull();
  expect(r.data.rejected).toEqual([]);
  return s.id;
}
const count = async (table: string, user: string) => (await sql<{ n: number }>(`select count(*)::int as n from public.${table} where user_id = $1`, [user]))[0].n;

describe('deleting a workout', () => {
  it('takes everything in it, works records out again, and leaves other workouts', async () => {
    const ana = await registerAccount('Ana');
    const { data: ex } = await ana.client.from('exercises').select('id, name').in('name', ['Barbell Curl', 'Barbell Bench Press']);
    const id = (n: string) => ex!.find((x) => x.name === n)!.id as string;
    const curl = item(id('Barbell Curl'), 'Barbell Curl');
    const t = Date.now() - 5 * DAY;
    await workout(ana.client, [curl], '2026-11-16', t, 60);
    // A superset broken apart, whose blocks point at each other; and a workout that was split from this one.
    const middle = await workout(ana.client, [{ ...curl, superset: 'A' }, item(id('Barbell Bench Press'), 'Barbell Bench Press', 'A')], '2026-11-17', t + DAY, 100, { broken: true });
    const last = await workout(ana.client, [curl], '2026-11-18', t + 2 * DAY, 80);
    expect(await count('session_blocks', ana.id)).toBeGreaterThan(3);
    await sql('update public.sessions set split_from_session_id = $1 where id = $2', [middle, last]);
    const records = async () => (await sql<{ record_types: string[] }>(
      `select l.record_types from public.set_logs l join public.session_exercises e on e.id = l.session_exercise_id where e.session_id = $1`, [last]))[0].record_types;
    expect(await records()).toEqual([]); // 80 does not beat 100

    expect(await deleteWorkout(ana.client, middle)).toBeNull();
    expect(await count('sessions', ana.id)).toBe(2);
    expect(await count('session_blocks', ana.id)).toBe(2);
    expect(await count('session_exercises', ana.id)).toBe(2);
    expect(await count('set_logs', ana.id)).toBe(2);
    expect(await records()).toContain('heaviest'); // 80 beats 60, now that 100 is gone
    expect(await deleteWorkout(ana.client, middle)).toBeNull(); // pressed twice
  });

  it('refuses one still running, deletes an empty one, and never reaches another person\'s', async () => {
    const ana = await registerAccount('Ana2');
    const ben = await registerAccount('Ben');
    const { data: ex } = await ana.client.from('exercises').select('id').eq('name', 'Barbell Curl').single();
    const curl = item(ex!.id, 'Barbell Curl');
    const done = await workout(ana.client, [curl], '2026-11-16', Date.now() - DAY, 60);
    const running = await workout(ana.client, [curl], '2026-11-17', Date.now(), 60, { running: true });
    expect(await deleteWorkout(ana.client, running)).toMatch(/running/);
    await deleteWorkout(ben.client, done);
    expect(await count('sessions', ana.id)).toBe(2);
    expect(await count('set_logs', ana.id)).toBe(2);
    await sql('update public.set_logs set deleted_at = now() where session_exercise_id in (select id from public.session_exercises where session_id = $1)', [done]);
    expect(await deleteWorkout(ana.client, done)).toBeNull();
    expect(await count('sessions', ana.id)).toBe(1);
  });
});
