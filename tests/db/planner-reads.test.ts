// After an edit the planner reads again only the lists the edit can touch
// (src/lib/planner-reads.ts). These tests make each kind of edit the planner
// makes, as the screens make it, and check that nothing the planner shows
// changed in a list it would not read.
import { beforeEach, describe, expect, it } from 'vitest';
import { makeDb, type Db } from './harness';
import { fillAccount } from './fixtures';
import { ALL_LISTS, ALSO_CHANGES, LIST_COLUMNS, LIST_TABLE, type ListName } from '@/lib/planner-reads';

let db: Db;
let u: string;
let r: Awaited<ReturnType<typeof fillAccount>>;

beforeEach(async () => {
  db = await makeDb();
  u = await db.register('reads@example.test', 'Reads');
  r = await fillAccount(db, u);
});

async function shown(): Promise<Record<ListName, string>> {
  const out = {} as Record<ListName, string>;
  for (const l of ALL_LISTS) out[l] = JSON.stringify(await db.as(u, `select ${LIST_COLUMNS[l]} from ${LIST_TABLE[l]} order by 1, 2`));
  return out;
}
/** Runs one edit and returns the lists it changed that the planner would not read again. */
async function missedBy(edited: ListName[], sql: string, params: unknown[]): Promise<ListName[]> {
  const before = await shown();
  await db.as(u, sql, params);
  const after = await shown();
  const changed = ALL_LISTS.filter((l) => before[l] !== after[l]);
  expect(changed.length, 'the edit changed something').toBeGreaterThan(0);
  const read = new Set(edited.flatMap((l) => [l, ...(ALSO_CHANGES[l] ?? [])]));
  return changed.filter((l) => !read.has(l));
}
const save = `select save_workout($1, (select jsonb_agg(to_jsonb(i) || $2::jsonb) from workout_items i where i.workout_id = $1 and i.id = $3), $4, $5)`;

describe('every planner edit is covered by the lists it reads again', () => {
  it('library exercises and their alternates', async () => {
    expect(await missedBy(['exercises'], `update exercises set name = 'New Name', rest_seconds = 33 where id = $1`, [r.curl])).toEqual([]);
    expect(await missedBy(['exercises'], `update exercises set archived_at = now() where id = $1`, [r.curl])).toEqual([]);
    expect(await missedBy(['alternates'], `insert into exercise_alternates (user_id, exercise_id, tier, name)
      values ($1, $2, 'bodyweight', 'Swap name') on conflict (exercise_id, tier) do update set name = excluded.name`, [u, r.curl])).toEqual([]);
    expect(await missedBy(['alternates'], `delete from exercise_alternates where exercise_id = $1`, [r.curl])).toEqual([]);
  }, 60_000);
  it('vocabulary: a rename, and a muscle group deleted with its focus values', async () => {
    expect(await missedBy(['terms'], `update vocabulary_terms set name = 'any bar' where kind = 'equipment' and name = 'barbell'`, [])).toEqual([]);
    const [g] = await db.as<{ id: string }>(u, `insert into vocabulary_terms (user_id, kind, name, sort_order) values ($1, 'muscle_group', 'Neck', 90) returning id`, [u]);
    await db.as(u, `insert into vocabulary_terms (user_id, kind, name, parent_id, sort_order) values ($1, 'focus', 'front', $2, 91)`, [u, g.id]);
    expect(await missedBy(['terms'], `delete from vocabulary_terms where id = $1`, [g.id])).toEqual([]);
  }, 60_000);
  it('a workout saved: its rows, a removed row with its overrides, and the sets it gives a campaign day', async () => {
    expect(await missedBy(['workouts'], `update workouts set name = 'Push B' where id = $1`, [r.workout])).toEqual([]);
    expect(await missedBy(['items'], save, [r.workout, '{"reps": 11}', r.items[2], [], '[]'])).toEqual([]);
    expect(await missedBy(['items'], save, [r.workout, '{}', r.items[2], [], JSON.stringify([{ campaign_day_id: r.day, workout_item_id: r.items[2], sets: 6 }])])).toEqual([]);
    expect(await missedBy(['items'], save, [r.workout, '{}', r.items[2], [r.items[2]], '[]'])).toEqual([]);
    expect(await db.as(u, `select 1 from campaign_day_overrides`)).toEqual([]); // the removed row took its override with it
  }, 60_000);
  it('a campaign: its days, their overrides, its length, a shift and its end', async () => {
    expect(await missedBy(['overrides'], `update campaign_day_overrides set reps = 12 where campaign_day_id = $1`, [r.day])).toEqual([]);
    const [w] = await db.as<{ id: string }>(u, `insert into workouts (user_id, name) values ($1, 'Pull A') returning id`, [u]);
    expect(await missedBy(['days'], `update campaign_days set workout_id = $2 where id = $1`, [r.day, w.id])).toEqual([]);
    expect(await db.as(u, `select 1 from campaign_day_overrides`)).toEqual([]); // the new workout cleared them
    expect(await missedBy(['days'], `delete from campaign_days where id = $1`, [r.day])).toEqual([]);
    expect(await missedBy(['campaigns'], `update campaigns set week_count = 3, name = 'Block One' where id = $1`, [r.campaign])).toEqual([]);
    expect(await missedBy(['shifts'], `delete from campaign_shifts where campaign_id = $1`, [r.campaign])).toEqual([]);
    expect(await missedBy(['campaigns'], `update campaigns set status = 'finished' where id = $1`, [r.campaign])).toEqual([]);
  }, 60_000);
  it('the database deletes nothing else along with a row the planner can delete', async () => {
    const table = Object.fromEntries(ALL_LISTS.map((l) => [LIST_TABLE[l], l])) as Record<string, ListName>;
    const links = await db.server<{ parent: string; child: string }>(`
      select distinct p.relname as parent, c.relname as child from pg_constraint k
      join pg_class p on p.oid = k.confrelid join pg_class c on c.oid = k.conrelid
      where k.contype = 'f' and k.confdeltype <> 'a' and p.oid <> c.oid and p.relnamespace = 'public'::regnamespace`);
    // The planner never deletes a profile, an exercise, a workout or a campaign (they are archived or finished).
    const deletable: ListName[] = ['terms', 'alternates', 'items', 'days', 'overrides', 'shifts'];
    const uncovered = links.filter((l) => table[l.parent] && table[l.child] && deletable.includes(table[l.parent]))
      .filter((l) => !ALSO_CHANGES[table[l.parent]]?.includes(table[l.child]));
    expect(uncovered).toEqual([]);
  }, 60_000);
});
