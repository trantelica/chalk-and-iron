// Stage 5G: the export. An account is filled, exported with the person's own
// access, and every file is read back: CSV columns and row counts match the
// data, the JSON round-trips, and one person's export holds nothing of another's.
import { beforeAll, describe, expect, it } from 'vitest';
import { makeDb, type Db } from './harness';
import { fillAccount } from './fixtures';
import { buildExportZip, EXPORT_TABLES, NOT_EXPORTED, parseCsv, readExport, readZip, type ReadTable, type Row } from '@/lib/export';

let db: Db;
let a: string;
let b: string;
let aRows: Awaited<ReturnType<typeof fillAccount>>;

/** Reads as the signed-in person, as the browser does (their pass, row-level security): never the server. */
const readAs = (user: string): ReadTable => async (table, order) =>
  (await db.as<{ j: Row }>(user, `select row_to_json(t) as j from public.${table} t order by ${order}`)).map((r) => r.j);

beforeAll(async () => {
  db = await makeDb();
  a = await db.register('a@example.test', 'Alex');
  b = await db.register('b@example.test', 'Blair', { inviter: a });
  aRows = await fillAccount(db, a);
  await fillAccount(db, b);
  // A lift record, a cardio record and an exercise with a comma, quote and new line in its name.
  await db.server(`update set_logs set record_types = '{heaviest}' where user_id = $1`, [a]);
  // A longer cardio entry with distance and calories: the database makes it a record.
  await db.server(`insert into cardio_logs (user_id, local_date, exercise_id, duration_seconds, distance, distance_unit, calories)
    select $1, '2026-11-17', e.id, 1800, 2.5, 'km', 90 from exercises e where e.user_id = $1 and e.name = 'Rowing Machine'`, [a]);
  await db.server(`update exercises set name = 'Curl, "heavy"' || chr(10) || 'one', is_cardio = false where id = $1`, [aRows.curl]);
});

describe('export', () => {
  it('covers every table that holds the person\'s data, except the ones left out on purpose', async () => {
    const tables = (await db.server<{ t: string }>(`select tablename as t from pg_tables where schemaname = 'public'`)).map((r) => r.t);
    const exported = EXPORT_TABLES.map((t) => t.table);
    expect(tables.filter((t) => !exported.includes(t) && !NOT_EXPORTED.includes(t))).toEqual([]);
    expect(new Set(exported).size).toBe(exported.length);
  });

  it('reads every file back: columns and row counts match, the JSON round-trips', async () => {
    const data = await readExport(readAs(a), new Date('2026-12-04T12:00:00Z'));
    const files = readZip(buildExportZip(data));
    expect(Object.keys(files).sort()).toEqual([
      'README.txt', 'everything.json', 'records.csv', ...EXPORT_TABLES.map((t) => `${t.file}.csv`)].sort());

    for (const t of EXPORT_TABLES) {
      const truth = await db.server<Row>(`select * from public.${t.table} where ${t.table === 'profiles' ? 'id' : 'user_id'} = $1 order by ${t.order}`, [a]);
      expect(truth.length, `${t.table} has rows in the fixture`).toBeGreaterThan(0);
      const csv = parseCsv(files[`${t.file}.csv`]);
      const [head, ...body] = csv;
      expect(head, t.file).toEqual(Object.keys(truth[0]));
      expect(body.length, t.file).toBe(truth.length);
      // Every cell is the value as text (lists and nested values as JSON).
      const text = (v: unknown) => v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
      body.forEach((cells, i) => expect(cells, `${t.file} row ${i}`).toEqual(head.map((c) => text(data.tables[t.file][i][c]))));
      expect(data.tables[t.file].map((r) => r[t.table === 'profiles' ? 'id' : 'user_id'])).toEqual(truth.map((r) => r[t.table === 'profiles' ? 'id' : 'user_id']));
    }

    // The awkward name survives the spreadsheet file.
    const ex = parseCsv(files['exercises.csv']);
    expect(ex.slice(1).map((r) => r[ex[0].indexOf('name')])).toContain('Curl, "heavy"\none');

    // Phase 5 fields are in.
    expect(parseCsv(files['exercises.csv'])[0]).toContain('is_cardio');
    expect(parseCsv(files['cardio_logs.csv'])[0]).toEqual(expect.arrayContaining(['calories', 'record_types', 'exercise_id']));
    expect(parseCsv(files['workout_items.csv'])[0]).toEqual(expect.arrayContaining(['minutes', 'distance', 'calories']));
    expect(parseCsv(files['settings.csv'])[0]).toEqual(expect.arrayContaining(['notify_rest_alerts', 'reminder_on', 'reminder_time', 'skin', 'accent', 'background', 'totals_unit']));
    expect(parseCsv(files['coach_profile.csv'])[0]).toContain('cardio_plan');

    // Records: one lift, one cardio.
    const rec = parseCsv(files['records.csv']);
    const [held] = await db.server<{ n: number }>(`select (select coalesce(sum(cardinality(record_types)), 0) from set_logs where user_id = $1)::int
      + (select coalesce(sum(cardinality(record_types)), 0) from cardio_logs where user_id = $1)::int as n`, [a]);
    expect(held.n).toBeGreaterThan(1);
    expect(rec.length - 1).toBe(held.n);
    expect(new Set(rec.slice(1).map((r) => r[0]))).toEqual(new Set(['cardio', 'lift']));

    // The complete file round-trips to what was read.
    const json = JSON.parse(files['everything.json']);
    expect(json.exported_at).toBe('2026-12-04T12:00:00.000Z');
    for (const t of EXPORT_TABLES) expect(json[t.file], t.file).toEqual(JSON.parse(JSON.stringify(data.tables[t.file])));
    expect(json.records).toEqual(data.records);
  });

  it('holds none of another person\'s data, and nothing left out on purpose', async () => {
    const data = await readExport(readAs(a));
    const zipText = Object.values(readZip(buildExportZip(data))).join('\n');
    const ids = async (u: string) => (await db.server<{ id: string }>(
      `select id::text from exercises where user_id = $1 union select id::text from sessions where user_id = $1
       union select id::text from set_logs where user_id = $1 union select id::text from workouts where user_id = $1
       union select id::text from gyms where user_id = $1 union select id::text from proposals where user_id = $1`, [u])).map((r) => r.id);
    for (const id of await ids(b)) expect(zipText).not.toContain(id);
    expect(zipText).not.toContain('b@example.test');
    expect(zipText).not.toContain('Blair');
    // Every row in every file belongs to A.
    for (const t of EXPORT_TABLES) for (const r of data.tables[t.file]) expect(r.user_id ?? r.id).toBe(a);
    expect(zipText).not.toContain('push.example');
    // Own counts match what the server holds for A.
    const [n] = await db.server<{ n: number }>(`select count(*)::int as n from set_logs where user_id = $1`, [a]);
    expect(data.tables.sets.length).toBe(n.n);
    for (const u of [b]) expect((await readExport(readAs(u))).tables.sessions.every((s) => s.user_id === u)).toBe(true);
  });
});
