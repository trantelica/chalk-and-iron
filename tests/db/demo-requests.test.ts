// Ask for a demo (29 Dec 2026; docs/FORM_DEMOS.md Section 5): who may ask, what
// an admin sees, deciding, and the notification.
import { beforeEach, describe, expect, it } from 'vitest';
import { makeDb, type Db } from './harness';

let db: Db;
let admin: string;
let sam: string;
beforeEach(async () => {
  db = await makeDb();
  admin = await db.register('nate@example.test', 'Nate', { admin: true });
  sam = await db.register('sam@example.test', 'Sam', { inviter: admin });
});

interface Req { id: string; name: string; muscle: string; equipment: string; added_by: string; status: string; reason: string | null; decided_at: Date | null }
interface Card { id: string; name: string; muscle: string; equipment: string; added_by: string; status: string; asked_by: string; email: string }
const exercise = async (who: string, name: string) => (await db.server<{ id: string }>(`select id from exercises where user_id = $1 and name = $2`, [who, name]))[0].id;
const ask = async (who: string, id: string, coach = false) => (await db.as<Req>(who, `select * from request_demo($1)`, [id], { coach }))[0];
const cards = (who = admin, coach = false) => db.as<Card>(who, `select * from admin_demo_requests()`, [], { coach });
const decide = (ids: string[], status: string, reason: string | null = null, who = admin, coach = false) =>
  db.as(who, `select admin_decide_demo($1, $2, $3)`, [ids, status, reason], { coach });
const own = (who: string, coach = false) => db.as<Req>(who, `select * from demo_requests`, [], { coach });
const phone = (who: string) => db.server(`insert into push_subscriptions (user_id, endpoint, keys) values ($1::uuid, 'https://push.example/' || $1::text, '{}')`, [who]);
const notices = () => db.server<{ user_id: string; ref: string }>(`select user_id, ref from notifications where kind = 'demo_request'`);

describe('asking', () => {
  it('keeps the exercise as it is, and shows the admin who asked and how to reach them', async () => {
    const r = await ask(sam, await exercise(sam, 'Barbell Good Morning'));
    expect(r).toMatchObject({ name: 'Barbell Good Morning', equipment: 'barbell', added_by: 'starter', status: 'waiting', reason: null });
    expect(r.muscle).not.toBe('');
    expect(await cards()).toEqual([expect.objectContaining({ id: r.id, name: 'Barbell Good Morning', equipment: 'barbell', asked_by: 'Sam', email: 'sam@example.test', status: 'waiting' })]);
  });

  it('works for an exercise made by a swap, with no muscle group or equipment', async () => {
    const [e] = await db.server<{ id: string }>(`insert into exercises (user_id, name, default_unit, created_via) values ($1, 'Landmine Press', 'lb', 'swap') returning id`, [sam]);
    expect(await ask(sam, e.id)).toMatchObject({ name: 'Landmine Press', muscle: '', equipment: '', added_by: 'swap' });
  });

  it('twice for one exercise is one request, with one notification', async () => {
    await phone(admin);
    const id = await exercise(sam, 'Barbell Good Morning');
    const first = await ask(sam, id);
    expect((await ask(sam, id)).id).toBe(first.id);
    expect(await own(sam)).toHaveLength(1);
    expect(await notices()).toEqual([{ user_id: admin, ref: first.id }]);
  });

  it('asking again does not undo a decision, but a renamed exercise may ask afresh', async () => {
    const id = await exercise(sam, 'Barbell Good Morning');
    const first = await ask(sam, id);
    await decide([first.id], 'declined', 'Too rare');
    expect(await ask(sam, id)).toMatchObject({ id: first.id, status: 'declined', reason: 'Too rare' });
    await db.server(`update exercises set name = 'Zercher Squat' where id = $1`, [id]);
    expect(await ask(sam, id)).toMatchObject({ name: 'Zercher Squat', status: 'waiting', reason: null });
    expect(await own(sam)).toHaveLength(1);
  });

  it('refuses a coach, someone else\'s exercise, one not saved yet, cardio, and a deactivated account', async () => {
    const id = await exercise(sam, 'Barbell Good Morning');
    await expect(ask(sam, id, true)).rejects.toThrow(/Only you can ask/);
    await expect(ask(admin, id)).rejects.toThrow(/not in your account yet/);
    await expect(ask(sam, '00000000-0000-4000-8000-000000000000')).rejects.toThrow(/not in your account yet/);
    await expect(ask(sam, await exercise(sam, 'Rowing Machine'))).rejects.toThrow(/Cardio/);
    await db.as(admin, `select admin_set_active($1, false)`, [sam]);
    await expect(ask(sam, id)).rejects.toThrow(/Only you can ask/);
    expect(await cards()).toEqual([]);
  });

  it('cannot be written directly, and each person reads only their own', async () => {
    const id = await exercise(sam, 'Barbell Good Morning');
    await ask(sam, id);
    await expect(db.as(sam, `update demo_requests set status = 'making'`)).rejects.toThrow(/permission denied/);
    await expect(db.as(sam, `delete from demo_requests`)).rejects.toThrow(/permission denied/);
    await expect(db.as(sam, `insert into demo_requests (user_id, exercise_id, name, added_by) values ($1, $2, 'x', 'starter')`, [sam, id])).rejects.toThrow(/permission denied/);
    expect(await own(sam)).toHaveLength(1);
    expect(await own(admin)).toEqual([]);
    expect(await own(sam, true)).toEqual([]);
  });
});

describe('the notification', () => {
  it('goes to every admin with a phone, never to the person asking', async () => {
    const other = await db.register('ann@example.test', 'Ann', { inviter: admin });
    await db.as(admin, `select admin_set_admin($1, true)`, [other]);
    for (const p of [admin, other, sam]) await phone(p);
    const r = await ask(admin, await exercise(admin, 'Barbell Good Morning'));
    expect(await notices()).toEqual([{ user_id: other, ref: r.id }]);
  });

  it('none when no admin has allowed them; the request still stands', async () => {
    await ask(sam, await exercise(sam, 'Barbell Good Morning'));
    expect(await notices()).toEqual([]);
    expect(await cards()).toHaveLength(1);
  });
});

describe('deciding', () => {
  it('covers every request on the card, and each person sees the answer', async () => {
    const a = await ask(sam, await exercise(sam, 'Barbell Good Morning'));
    const b = await ask(admin, await exercise(admin, 'Barbell Good Morning'));
    await decide([a.id, b.id], 'making');
    expect((await own(sam))[0]).toMatchObject({ status: 'making' });
    expect((await own(sam))[0].decided_at).not.toBeNull();
    expect((await cards()).map((c) => c.status)).toEqual(['making', 'making']);
    await decide([a.id, b.id], 'waiting');
    expect((await own(sam))[0]).toMatchObject({ status: 'waiting', decided_at: null });
    await decide([a.id, b.id], 'declined', '  A close \n match exists  ');
    expect((await own(sam))[0]).toMatchObject({ status: 'declined', reason: 'A close match exists' });
    expect(await cards()).toEqual([]);
  });

  it('is for an admin only, and takes only the three answers', async () => {
    const r = await ask(sam, await exercise(sam, 'Barbell Good Morning'));
    for (const [who, coach] of [[sam, false], [admin, true]] as const) {
      await expect(cards(who, coach)).rejects.toThrow(/admin/);
      await expect(decide([r.id], 'making', null, who, coach)).rejects.toThrow(/admin/);
    }
    await expect(decide([r.id], 'done')).rejects.toThrow(/waiting, being made or declined/);
    await expect(decide([r.id], 'declined', 'x'.repeat(301))).rejects.toThrow(/300 characters/);
    expect((await own(sam))[0].status).toBe('waiting');
  });

  it('goes when the account goes', async () => {
    await ask(sam, await exercise(sam, 'Barbell Good Morning'));
    await db.pg.query(`delete from auth.users where id = $1`, [sam]);
    expect(await db.server(`select * from demo_requests`)).toEqual([]);
  });
});

it('the change can be run twice, and keeps the notifications already there', async () => {
  const { readFileSync } = await import('node:fs');
  await phone(sam);
  await db.server(`insert into notifications (user_id, kind, ref) values ($1, 'coach_card', 'x'), ($1, 'reminder', '2026-12-28')`, [sam]);
  await ask(sam, await exercise(sam, 'Barbell Good Morning'));
  await db.pg.exec(readFileSync('supabase/migrations/20261229000100_demo_requests.sql', 'utf8'));
  expect(await own(sam)).toHaveLength(1);
  expect(await db.server(`select 1 from notifications`)).toHaveLength(2);
});
