// The data export (stage 5G): one zip holding a spreadsheet file (CSV) per kind
// of record the person owns, plus one complete JSON file for moving to another
// tool. Everything is read with the person's own sign-in (row-level security
// fences it to them); nothing here uses the service key. No library: the zip
// is written stored (uncompressed), which every unzip tool opens.

export type Row = Record<string, unknown>;

/** Reads every row of one table the signed-in person can see. Passed in, so the browser and the tests each bring their own. */
export type ReadTable = (table: string, orderBy: string) => Promise<Row[]>;

/** The kinds of record exported: file name, table, and the column that gives a stable order. */
export const EXPORT_TABLES: Array<{ file: string; table: string; order: string }> = [
  { file: 'settings', table: 'profiles', order: 'id' },
  { file: 'exercises', table: 'exercises', order: 'id' },
  { file: 'exercise_alternates', table: 'exercise_alternates', order: 'id' },
  { file: 'exercise_display_units', table: 'exercise_display_units', order: 'exercise_id' },
  { file: 'workouts', table: 'workouts', order: 'id' },
  { file: 'workout_items', table: 'workout_items', order: 'id' },
  { file: 'campaigns', table: 'campaigns', order: 'id' },
  { file: 'campaign_days', table: 'campaign_days', order: 'id' },
  { file: 'campaign_day_changes', table: 'campaign_day_overrides', order: 'id' },
  { file: 'campaign_shifts', table: 'campaign_shifts', order: 'id' },
  { file: 'today_plans', table: 'today_plans', order: 'id' },
  { file: 'sessions', table: 'sessions', order: 'id' },
  { file: 'session_blocks', table: 'session_blocks', order: 'id' },
  { file: 'session_exercises', table: 'session_exercises', order: 'id' },
  { file: 'sets', table: 'set_logs', order: 'id' },
  { file: 'cardio_logs', table: 'cardio_logs', order: 'id' },
  { file: 'gyms', table: 'gyms', order: 'id' },
  { file: 'vocabulary', table: 'vocabulary_terms', order: 'id' },
  { file: 'coach_profile', table: 'coach_profiles', order: 'user_id' },
  { file: 'proposals', table: 'proposals', order: 'id' },
  { file: 'proposal_targets', table: 'proposal_targets', order: 'id' },
  { file: 'weekly_checkins', table: 'weekly_checkins', order: 'id' },
  { file: 'tour_and_tips', table: 'intro_progress', order: 'item' },
  { file: 'days_used', table: 'usage_days', order: 'first_used_at' },
  { file: 'demo_requests', table: 'demo_requests', order: 'created_at' },
];

/** Left out on purpose: phone push keys, the sync and alert plumbing, and the connector's call log. */
export const NOT_EXPORTED = ['push_subscriptions', 'received_changes', 'rest_alerts', 'connector_calls', 'notifications', 'invites', 'admin_actions'];

export interface ExportData {
  exported_at: string;
  /** The tables as read, keyed by file name. */
  tables: Record<string, Row[]>;
  /** The records the person holds, worked out from their sets and cardio entries. */
  records: Row[];
}

export async function readExport(read: ReadTable, now = new Date()): Promise<ExportData> {
  const tables: Record<string, Row[]> = {};
  for (const t of EXPORT_TABLES) tables[t.file] = await read(t.table, t.order);
  return { exported_at: now.toISOString(), tables, records: workOutRecords(tables) };
}

/** One row per record held: a lift's set that holds one, a cardio row logged in a workout that does, or a cardio entry that does. */
export function workOutRecords(tables: Record<string, Row[]>): Row[] {
  const out: Row[] = [];
  const session = new Map(tables.sessions.map((s) => [s.id, s]));
  const se = new Map(tables.session_exercises.map((s) => [s.id, s]));
  const name = new Map(tables.exercises.map((e) => [e.id, e.name]));
  for (const s of tables.sets) {
    const types = (s.record_types as string[] | null) ?? [];
    if (!types.length) continue;
    const ex = se.get(s.session_exercise_id);
    const sess = ex ? session.get(ex.session_id) : undefined;
    const exercise = (ex && (name.get(ex.exercise_id) ?? ex.exercise_name_then)) ?? '';
    const local_date = sess?.local_date ?? '';
    // A cardio row logged in a workout is a set with a time (stage 5B): its records are cardio ones.
    const cardio = s.duration_seconds !== null && s.duration_seconds !== undefined;
    for (const record of types) {
      out.push(cardio
        ? { kind: 'cardio', record, exercise, local_date, duration_seconds: s.duration_seconds, distance: s.distance ?? '', distance_unit: s.distance_unit ?? '', calories: s.calories ?? '', set_id: s.id }
        : { kind: 'lift', record, exercise, local_date, weight_lb: s.weight_lb ?? '', reps: s.reps ?? '', set_id: s.id });
    }
  }
  for (const c of tables.cardio_logs) {
    const types = (c.record_types as string[] | null) ?? [];
    for (const record of types) {
      out.push({
        kind: 'cardio', record, exercise: name.get(c.exercise_id) ?? '', local_date: c.local_date ?? '',
        duration_seconds: c.duration_seconds ?? '', distance: c.distance ?? '', distance_unit: c.distance_unit ?? '', calories: c.calories ?? '', cardio_log_id: c.id,
      });
    }
  }
  return out;
}

// --- CSV ---------------------------------------------------------------------

function cell(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Rows to CSV text: the columns are every column seen, in the order first seen; a UTF-8 mark first so a spreadsheet reads accents; lists and nested values as JSON. */
export function toCsv(rows: Row[]): string {
  const cols: string[] = [];
  for (const r of rows) for (const k of Object.keys(r)) if (!cols.includes(k)) cols.push(k);
  if (!cols.length) return '﻿';
  return '﻿' + [cols.map(cell).join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n') + '\r\n';
}

/** Reads a CSV made by toCsv back into rows of text (for the tests and for anyone checking an export). */
export function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [], field = '', quoted = false, i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  for (; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\r') { /* the \n that follows ends the row */ }
    else if (ch === '\n') { row.push(field); out.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); out.push(row); }
  return out;
}

// --- zip (stored) ------------------------------------------------------------

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
export function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A zip of the given files (name → text), each stored whole. */
export function makeZip(files: Array<{ name: string; text: string }>, now = new Date()): Uint8Array {
  const enc = new TextEncoder();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts: Uint8Array[] = [], central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true); local.setUint16(10, dosTime, true); local.setUint16(12, dosDate, true);
    local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true); local.setUint16(28, 0, true);
    parts.push(new Uint8Array(local.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true); c.setUint16(12, dosTime, true); c.setUint16(14, dosDate, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const size = central.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, size, true); end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) { out.set(p, at); at += p.length; }
  return out;
}

/** Reads the files back out of a zip made by makeZip (for the tests and for anyone checking an export). */
export function readZip(zip: Uint8Array): Record<string, string> {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength), dec = new TextDecoder();
  const out: Record<string, string> = {};
  let at = v.getUint32(zip.length - 22 + 16, true);
  const count = v.getUint16(zip.length - 22 + 10, true);
  for (let i = 0; i < count; i++) {
    const size = v.getUint32(at + 24, true), nameLen = v.getUint16(at + 28, true), local = v.getUint32(at + 42, true);
    const name = dec.decode(zip.subarray(at + 46, at + 46 + nameLen));
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const data = zip.subarray(start, start + size);
    if (v.getUint32(at + 16, true) !== crc32(data)) throw new Error(`${name} is damaged`);
    out[name] = dec.decode(data);
    at += 46 + nameLen;
  }
  return out;
}

// --- the whole export --------------------------------------------------------

const README = `Chalk and Iron: your data export

Every .csv file opens in a spreadsheet (Numbers, Excel, Google Sheets): one file for each kind of record.
everything.json holds all of it in one file, for moving to another tool.

Dates are year-month-day. Weights are stored in pounds (weight_lb) with what you typed and its unit beside it.
Lists and nested values sit in one cell as JSON. An empty file means you have none of that kind yet.
records.csv lists the records you hold, worked out from your sets and cardio entries.
Not included: phone notification keys, sync and alert bookkeeping, and the coach connection's call log.
`;

export function buildExportZip(data: ExportData): Uint8Array {
  const files: Array<{ name: string; text: string }> = [{ name: 'README.txt', text: README }];
  for (const t of EXPORT_TABLES) files.push({ name: `${t.file}.csv`, text: toCsv(data.tables[t.file]) });
  files.push({ name: 'records.csv', text: toCsv(data.records) });
  files.push({ name: 'everything.json', text: JSON.stringify({ exported_at: data.exported_at, ...data.tables, records: data.records }, null, 2) });
  return makeZip(files, new Date(data.exported_at));
}

export const exportFileName = (now = new Date()) => `chalk-and-iron-export-${now.toISOString().slice(0, 10)}.zip`;
