// Band exercises are bodyweight exercises (Nathan, 17 November 2026).
import { describe, expect, it } from 'vitest';
import { makeDb, starter } from './harness';

const bandNames: string[] = starter.exercises.filter((e: { equipment: string }) => e.equipment === 'band').map((e: { name: string }) => e.name);

describe('band exercises are bodyweight', () => {
  it('a new account gets its 14 band exercises as bodyweight', async () => {
    const db = await makeDb();
    const me = await db.register('me@example.test', 'Me');
    expect(bandNames).toHaveLength(14);
    const rows = await db.server<{ name: string; default_unit: string }>(
      `select name, default_unit from exercises where user_id = $1 and name = any($2)`, [me, bandNames]);
    expect(rows).toHaveLength(14);
    expect(rows.every((r) => r.default_unit === 'bw')).toBe(true);
  }, 60000);
});
