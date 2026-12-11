// Accounts, invites, resets, the admin page and deletion (spec Sections 2
// and 10, design Section 4).
import { beforeEach, describe, expect, it } from 'vitest';
import { makeDb, starter, type Db } from './harness';
import { fillAccount } from './fixtures';

// A cardio entry names a cardio exercise: the person's own Outdoor Run, looked up by the server.
const outdoorRun = async (u: string) => (await db.server<{ id: string }>(`select id from exercises where user_id = $1 and name = 'Outdoor Run'`, [u]))[0].id;
let db: Db;
let admin: string;

beforeEach(async () => {
  db = await makeDb();
  admin = await db.register('nathan@example.test', 'Nathan');
});

async function newAuthUser(email: string) {
  return (await db.pg.query<{ id: string }>(`insert into auth.users (email) values ($1) returning id`, [email])).rows[0].id;
}
const register = (code: string, id: string, email: string) =>
  db.server(`select register_with_invite($1, $2, $3, 'Friend', 'America/Denver', $4)`, [code, id, email, JSON.stringify(starter)]);

describe('the first admin', () => {
  it('is made once, from a bootstrap invite that works only while no account exists', async () => {
    const me = await db.as<{ is_admin: boolean }>(admin, `select is_admin from profiles`);
    expect(me).toEqual([{ is_admin: true }]);
    await expect(db.server(`select bootstrap_first_admin_invite('again')`)).rejects.toThrow(/already exist/);
  });

  it('cannot be bootstrapped by a signed-in person', async () => {
    await expect(db.as(admin, `select bootstrap_first_admin_invite('x')`)).rejects.toThrow();
  });
});

describe('invites', () => {
  it('a link works once, and the link secret is never stored', async () => {
    const [{ code }] = await db.as<{ code: string }>(admin, `select code from admin_create_invite('Sam')`);
    expect(code).toMatch(/^[0-9a-f]{64}$/);
    const stored = await db.server(`select 1 from invites where code_hash = $1`, [code]);
    expect(stored).toEqual([]);
    expect(await db.server(`select valid, reason from check_link($1)`, [code])).toEqual([{ valid: true, reason: 'ok' }]);
    const sam = await newAuthUser('sam@example.test');
    await register(code, sam, 'sam@example.test');
    expect(await db.server(`select valid, reason from check_link($1)`, [code])).toEqual([{ valid: false, reason: 'used' }]);
    const other = await newAuthUser('other@example.test');
    await expect(register(code, other, 'other@example.test')).rejects.toThrow(/not valid/);
  });

  it('a new account is not an admin and cannot invite anyone', async () => {
    const sam = await db.register('sam@example.test', 'Sam', { inviter: admin });
    expect(await db.as(sam, `select is_admin from profiles`)).toEqual([{ is_admin: false }]);
    await expect(db.as(sam, `select * from admin_create_invite('x')`)).rejects.toThrow(/Only an admin/);
    await expect(db.as(sam, `select * from admin_list_accounts()`)).rejects.toThrow(/Only an admin/);
    // Nor can they make themselves an admin by editing their profile.
    await expect(db.as(sam, `update profiles set is_admin = true`)).rejects.toThrow();
  });

  it('a cancelled or expired link does not work', async () => {
    const [{ invite_id, code }] = await db.as<{ invite_id: string; code: string }>(admin, `select * from admin_create_invite('Pat')`);
    await db.as(admin, `select admin_cancel_link($1)`, [invite_id]);
    await expect(register(code, await newAuthUser('pat@example.test'), 'pat@example.test')).rejects.toThrow(/not valid/);
    const [{ invite_id: i2, code: c2 }] = await db.as<{ invite_id: string; code: string }>(admin, `select * from admin_create_invite('Lee')`);
    await db.server(`update invites set expires_at = now() - interval '1 minute' where id = $1`, [i2]);
    expect(await db.server(`select reason from check_link($1)`, [c2])).toEqual([{ reason: 'expired' }]);
    await expect(register(c2, await newAuthUser('lee@example.test'), 'lee@example.test')).rejects.toThrow(/not valid/);
  });

  it('expires 7 days after it is made, and the admin page lists it', async () => {
    const [{ expires_at }] = await db.as<{ expires_at: Date }>(admin, `select expires_at from admin_create_invite('Kim')`);
    const days = (new Date(expires_at).getTime() - Date.now()) / 86400000;
    expect(days).toBeGreaterThan(6.99);
    expect(days).toBeLessThan(7.01);
    const links = await db.as<{ label: string; state: string }>(admin, `select label, state from admin_list_links()`);
    expect(links).toContainEqual({ label: 'Kim', state: 'waiting' });
  });
});

describe('the admin page holds no training data', () => {
  it('lists account details only', async () => {
    const cols = await db.as<{ c: string }>(admin, `select * from admin_list_accounts() limit 1`);
    expect(Object.keys(cols[0]).sort()).toEqual(
      ['account_status', 'delete_requested_at', 'display_name', 'email', 'id', 'is_admin', 'joined', 'purge_after'].sort());
  });

  it('an admin cannot read another person\'s training data', async () => {
    const sam = await db.register('sam@example.test', 'Sam', { inviter: admin });
    await fillAccount(db, sam);
    for (const t of ['exercises', 'sessions', 'set_logs', 'coach_profiles', 'proposals', 'gyms', 'cardio_logs']) {
      const seen = await db.as<{ n: number }>(admin, `select count(*)::int as n from ${t} where user_id = $1`, [sam]);
      expect(seen[0].n, t).toBe(0);
    }
  });

  it('records every admin action', async () => {
    const sam = await db.register('sam@example.test', 'Sam', { inviter: admin });
    await db.as(admin, `select admin_set_active($1, false)`, [sam]);
    await db.as(admin, `select admin_set_active($1, true)`, [sam]);
    await db.as(admin, `select admin_set_admin($1, true)`, [sam]);
    const log = await db.server<{ action: string }>(`select action from admin_actions order by at, action`);
    expect(log.map((r) => r.action)).toEqual(expect.arrayContaining(['create_invite', 'deactivate', 'reactivate', 'make_admin']));
  });
});

describe('the last admin is protected', () => {
  it('cannot be deactivated, deleted or unmade', async () => {
    await expect(db.as(admin, `select admin_set_active($1, false)`, [admin])).rejects.toThrow(/last admin/);
    await expect(db.as(admin, `select admin_set_admin($1, false)`, [admin])).rejects.toThrow(/last admin/);
    await expect(db.as(admin, `select admin_request_delete($1)`, [admin])).rejects.toThrow(/last admin/);
    await expect(db.as(admin, `select request_my_account_deletion()`)).rejects.toThrow(/last admin/);
  });

  it('can step down once another admin exists', async () => {
    const sam = await db.register('sam@example.test', 'Sam', { inviter: admin });
    await db.as(admin, `select admin_set_admin($1, true)`, [sam]);
    await db.as(sam, `select admin_set_admin($1, false)`, [admin]);
    expect(await db.as(admin, `select is_admin from profiles`)).toEqual([{ is_admin: false }]);
  });
});

describe('resetting a locked-out person', () => {
  it('making the link cuts off the old sign-in at once: sessions ended, older passes refused, notice left', async () => {
    const sam = await db.register('sam@example.test', 'Sam', { inviter: admin });
    await db.pg.query(`insert into auth.sessions (user_id) values ($1), ($1)`, [sam]);
    const before = Math.floor(Date.now() / 1000) - 60;
    // Before the reset, Sam's existing pass works, from the app and from a coach.
    expect((await db.as<{ n: number }>(sam, `select count(*)::int as n from exercises`, [], { issuedAt: before }))[0].n).toBe(starter.exercises.length);
    const [{ code }] = await db.server<{ code: string }>(`select code from server_create_reset($1, $2)`, [admin, sam]);
    // Straight away, without the link being opened: every session is gone...
    expect((await db.pg.query(`select 1 from auth.sessions where user_id = $1`, [sam])).rows).toHaveLength(0);
    // ...and the old pass sees nothing and can change nothing, for the app and a coach.
    for (const coach of [false, true]) {
      expect(await db.as(sam, `select count(*)::int as n from exercises`, [], { issuedAt: before, coach })).toEqual([{ n: 0 }]);
      expect(await db.as(sam, `select count(*)::int as n from profiles`, [], { issuedAt: before, coach })).toEqual([{ n: 0 }]);
    }
    await expect(db.as(sam, `insert into cardio_logs (user_id, local_date, exercise_id, duration_seconds) values ($1, '2026-11-17', $2, 60)`, [sam, await outdoorRun(sam)], { issuedAt: before })).rejects.toThrow();
    // Opening the link works once, and a pass issued after it works again.
    const [{ who }] = await db.server<{ who: string }>(`select redeem_reset($1) as who`, [code]);
    expect(who).toBe(sam);
    const after = Math.floor(Date.now() / 1000) + 1;
    expect((await db.as<{ n: number }>(sam, `select count(*)::int as n from exercises`, [], { issuedAt: after }))[0].n).toBe(starter.exercises.length);
    const [notice] = await db.as<{ reset_notice_at: Date | null }>(sam, `select reset_notice_at from profiles`, [], { issuedAt: after });
    expect(notice.reset_notice_at).not.toBeNull();
    await expect(db.server(`select redeem_reset($1)`, [code])).rejects.toThrow(/not valid/);
    // Training data is untouched.
    expect((await db.server<{ n: number }>(`select count(*)::int as n from exercises where user_id = $1`, [sam]))[0].n).toBe(starter.exercises.length);
  });

  it('stays shut after the link is opened: a pass renewed from an older sign-in is refused (Phase 1 review)', async () => {
    const sam = await db.register('sam@example.test', 'Sam', { inviter: admin });
    const before = Math.floor(Date.now() / 1000) - 60;
    const [{ code }] = await db.server<{ code: string }>(`select code from server_create_reset($1, $2)`, [admin, sam]);
    await db.server(`select redeem_reset($1)`, [code]);
    const after = Math.floor(Date.now() / 1000) + 1;
    // A device or coach app that kept its renewal token fetches a fresh pass after the link is opened.
    // The pass is new, but its sign-in began before the reset, so it sees nothing.
    for (const coach of [false, true]) {
      expect(await db.as(sam, `select count(*)::int as n from exercises`, [], { issuedAt: after, signedInAt: before, coach })).toEqual([{ n: 0 }]);
      expect(await db.as(sam, `select count(*)::int as n from profiles`, [], { issuedAt: after, signedInAt: before, coach })).toEqual([{ n: 0 }]);
    }
    await expect(db.as(sam, `insert into cardio_logs (user_id, local_date, exercise_id, duration_seconds) values ($1, '2026-11-17', $2, 60)`, [sam, await outdoorRun(sam)], { issuedAt: after, signedInAt: before })).rejects.toThrow();
    // A pass issued in the same whole second as the reset, just before it, is refused too.
    const [{ cut }] = await db.server<{ cut: number }>(`select extract(epoch from sign_ins_cut_at)::int as cut from profiles where id = $1`, [sam]);
    expect(await db.as(sam, `select count(*)::int as n from profiles`, [], { issuedAt: cut - 1 })).toEqual([{ n: 0 }]);
    // A sign-in made through the link, or later, works.
    expect((await db.as<{ n: number }>(sam, `select count(*)::int as n from exercises`, [], { issuedAt: after, signedInAt: after }))[0].n).toBe(starter.exercises.length);
    // A pass with no sign-in time falls back to when it was issued.
    const [{ n }] = await db.pg.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: sam, role: 'authenticated', iat: after })]);
      await tx.exec(`set local role authenticated`);
      return (await tx.query<{ n: number }>(`select count(*)::int as n from exercises`)).rows;
    });
    expect(n).toBe(starter.exercises.length);
  });

  it('a reset of one person leaves everyone else signed in', async () => {
    const sam = await db.register('sam@example.test', 'Sam', { inviter: admin });
    const before = Math.floor(Date.now() / 1000) - 60;
    await db.server(`select code from server_create_reset($1, $2)`, [admin, sam]);
    expect((await db.as<{ n: number }>(admin, `select count(*)::int as n from exercises`, [], { issuedAt: before }))[0].n).toBe(starter.exercises.length);
  });

  it('a reset can only be made through the server, and only for an admin', async () => {
    const sam = await db.register('sam@example.test', 'Sam', { inviter: admin });
    // Not from a page, not even an admin's (found in Nathan's retest, 17 Nov 2026).
    await expect(db.as(admin, `select code from admin_create_reset($1)`, [sam])).rejects.toThrow(/permission denied/);
    await expect(db.as(admin, `select code from server_create_reset($1, $2)`, [admin, sam])).rejects.toThrow(/permission denied/);
    await expect(db.as(admin, `select code from server_create_reset($1, $2)`, [admin, sam], { coach: true })).rejects.toThrow(/permission denied/);
    // The server refuses when the person asking is not an admin.
    await expect(db.server(`select code from server_create_reset($1, $2)`, [sam, admin])).rejects.toThrow(/Only an admin/);
  });

  it('an invite link cannot be used as a reset, nor a reset as an invite', async () => {
    const sam = await db.register('sam@example.test', 'Sam', { inviter: admin });
    const [{ code: invite }] = await db.as<{ code: string }>(admin, `select code from admin_create_invite('x')`);
    await expect(db.server(`select redeem_reset($1)`, [invite])).rejects.toThrow(/not valid/);
    const [{ code: reset }] = await db.server<{ code: string }>(`select code from server_create_reset($1, $2)`, [admin, sam]);
    await expect(register(reset, await newAuthUser('z@example.test'), 'z@example.test')).rejects.toThrow(/not valid/);
  });

  it('a newer reset link replaces an older one', async () => {
    const sam = await db.register('sam@example.test', 'Sam', { inviter: admin });
    const [{ code: first }] = await db.server<{ code: string }>(`select code from server_create_reset($1, $2)`, [admin, sam]);
    await db.server(`select code from server_create_reset($1, $2)`, [admin, sam]);
    await expect(db.server(`select redeem_reset($1)`, [first])).rejects.toThrow(/not valid/);
  });
});

describe('deleting an account', () => {
  it('waits 14 days, then removes every row the person owns and nothing else', async () => {
    const sam = await db.register('sam@example.test', 'Sam', { inviter: admin });
    await fillAccount(db, sam);
    await fillAccount(db, admin);
    const until = await db.as<{ d: Date }>(sam, `select request_my_account_deletion() as d`);
    expect(new Date(until[0].d).getTime() - Date.now()).toBeGreaterThan(13.99 * 86400000);
    expect(await db.server(`select app.purge_deleted_accounts() as n`)).toEqual([{ n: 0 }]);
    await db.server(`update profiles set delete_requested_at = now() - interval '15 days' where id = $1`, [sam]);
    expect(await db.server(`select app.purge_deleted_accounts() as n`)).toEqual([{ n: 1 }]);
    const tables = (await db.server<{ t: string }>(`select table_name as t from information_schema.columns where table_schema = 'public' and column_name = 'user_id'`)).map((r) => r.t);
    for (const t of tables) {
      const left = await db.server<{ n: number }>(`select count(*)::int as n from ${t} where user_id = $1`, [sam]);
      expect(left[0].n, t).toBe(0);
    }
    expect((await db.server<{ n: number }>(`select count(*)::int as n from set_logs where user_id = $1`, [admin]))[0].n).toBe(1);
  });

  it('can be cancelled by the person, or undone by an admin, during the 14 days', async () => {
    const sam = await db.register('sam@example.test', 'Sam', { inviter: admin });
    await db.as(sam, `select request_my_account_deletion()`);
    await db.as(sam, `select cancel_my_account_deletion()`);
    expect(await db.as(sam, `select delete_requested_at from profiles`)).toEqual([{ delete_requested_at: null }]);
    await db.as(admin, `select admin_request_delete($1)`, [sam]);
    const [row] = await db.as<{ purge_after: Date }>(admin, `select purge_after from admin_list_accounts() where id = $1`, [sam]);
    expect(row.purge_after).not.toBeNull();
    await db.as(admin, `select admin_undo_delete($1)`, [sam]);
    await db.server(`update profiles set delete_requested_at = null where id = $1`, [sam]);
    expect(await db.server(`select app.purge_deleted_accounts() as n`)).toEqual([{ n: 0 }]);
  });
});

describe('profile settings', () => {
  it('a person can change their look and units, but not unlock a gated skin', async () => {
    await db.as(admin, `update profiles set skin = 'arcade', accent = 'green', totals_unit = 'kg'`);
    await db.server(`update profiles set skins_available = '{chalk}', skin = 'chalk' where id = $1`, [admin]);
    await expect(db.as(admin, `update profiles set skin = 'liquid'`)).rejects.toThrow();
    await expect(db.as(admin, `update profiles set skins_available = '{chalk,liquid}'`)).rejects.toThrow();
  });

  it('a person can pick any of the four backgrounds, and nothing else (Plate stack added 11 Dec)', async () => {
    for (const b of ['steel', 'plates', 'board', 'flat']) {
      await db.as(admin, `update profiles set background = $1`, [b]);
      expect(await db.as(admin, `select background from profiles`)).toEqual([{ background: b }]);
    }
    await expect(db.as(admin, `update profiles set background = 'weight_stack'`)).rejects.toThrow();
  });

  it('new accounts default to pounds, the Chalk and Iron skin, all skins available', async () => {
    const [p] = await db.as<Record<string, unknown>>(admin, `select totals_unit, skin, accent, background, skins_available from profiles`);
    expect(p).toEqual({ totals_unit: 'lb', skin: 'chalk', accent: null, background: 'flat', skins_available: ['chalk', 'arcade', 'liquid'] });
  });
});
