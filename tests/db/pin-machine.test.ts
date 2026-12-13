// "Selectorized Machine" becomes "Pin Machine" (Nate, 12 Dec 2026):
// supabase/migrations/20261212000100_pin_machine.sql.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeDb } from './harness';

const pin = readFileSync(join(import.meta.dirname, '..', '..', 'supabase', 'migrations', '20261212000100_pin_machine.sql'), 'utf8');

describe('renaming Selectorized Machine to Pin Machine in existing accounts', () => {
  it('renames the equipment value, the exercises, swap choices and gym lists, keeps ids, and is safe to rerun', async () => {
    const db = await makeDb();
    const me = await db.register('me@example.test', 'Me');
    // Put the account back as it was before the rename.
    await db.server(`update vocabulary_terms set name = 'selectorized machine' where user_id = $1 and kind = 'equipment' and name = 'pin machine'`, [me]);
    await db.server(`update exercises set name = 'Selectorized Machine ' || substr(name, 13) where user_id = $1 and name like 'Pin Machine %'`, [me]);
    await db.server(`update exercise_alternates set name = 'Selectorized Machine ' || substr(name, 13) where user_id = $1 and name like 'Pin Machine %'`, [me]);
    await db.server(`insert into gyms (user_id, name, equipment) values ($1, 'Club', array['Dumbbells', 'Selectorized chest press', 'selectorized machine', 'Pin machine chest press'])`, [me]);
    // One the account already has under the new name is left alone.
    await db.server(`update exercises set name = 'Pin Machine Ab Crunch' where user_id = $1 and name = 'Selectorized Machine Ab Crunch'`, [me]);
    await db.server(`insert into exercises (user_id, name, muscle_group_id, equipment_id, default_unit, created_via)
      select user_id, 'Selectorized Machine Ab Crunch', muscle_group_id, equipment_id, default_unit, 'planner' from exercises where user_id = $1 and name = 'Pin Machine Ab Crunch'`, [me]);
    const [{ id: press }] = await db.server<{ id: string }>(`select id from exercises where user_id = $1 and name = 'Selectorized Machine Chest Press'`, [me]);

    await db.pg.exec(pin);
    const check = async () => {
      expect(await db.server(`select name from vocabulary_terms where user_id = $1 and kind = 'equipment' and name ilike '%machine%' order by lower(name)`, [me]))
        .toEqual([{ name: 'cardio machine' }, { name: 'pin machine' }, { name: 'plate-loaded machine' }, { name: 'Smith machine' }]);
      const left = await db.server<{ name: string }>(`select name from exercises where user_id = $1 and name ilike 'selectorized%'`, [me]);
      expect(left).toEqual([{ name: 'Selectorized Machine Ab Crunch' }]);
      expect(await db.server(`select name from exercises where id = $1`, [press])).toEqual([{ name: 'Pin Machine Chest Press' }]);
      expect(await db.server(`select count(*)::int as n from exercise_alternates where user_id = $1 and name ilike '%selectorized%'`, [me])).toEqual([{ n: 0 }]);
      expect(await db.server(`select count(*)::int as n from exercise_alternates where user_id = $1 and name like 'Pin Machine %'`, [me])).not.toEqual([{ n: 0 }]);
      expect(await db.server(`select equipment from gyms where user_id = $1 and name = 'Club'`, [me]))
        .toEqual([{ equipment: ['Dumbbells', 'Pin machine chest press', 'pin machine'] }]);
    };
    await check();
    await db.pg.exec(pin);
    await check();
  }, 60000);
});
