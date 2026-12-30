// Does the live database know every table the migration files create? Run it
// after Nate runs a migration and before the pull request merges:
//   npm run live-check
// It only reads, signed out: the app's public pages, then the names the
// database's address knows. A signed-out caller is given no rows.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const APP = process.argv[2] ?? 'https://chalkandiron.vercel.app';
const folder = join(import.meta.dirname, '../supabase/migrations');
const sql = readdirSync(folder).filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(join(folder, f), 'utf8')).join('\n');
const names = (re) => new Set([...sql.matchAll(re)].map((m) => m[1]));
const gone = names(/drop table (?:if exists )?public\.(\w+)/gi);
const tables = [...names(/create table (?:if not exists )?public\.(\w+)/gi)].filter((t) => !gone.has(t)).sort();
// Only functions that cannot write and take nothing, so that asking changes nothing.
const functions = [...names(/create or replace function public\.(\w+)\(\)[^$]*?\bstable\b/gi)].filter((f) => !new RegExp(`drop function (?:if exists )?public\\.${f}\\b`, 'i').test(sql)).sort();

const text = async (url, headers) => (await fetch(url, { headers, signal: AbortSignal.timeout(20000) })).text();
const page = await text(`${APP}/signin`);
const code = (await Promise.all([...new Set(page.match(/\/_next\/static\/[^"\\ ]+\.js/g))].map((p) => text(APP + p)))).join('');
const url = code.match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0];
const apikey = code.match(/sb_publishable_[\w-]+/)?.[0];
if (!url || !apikey) { console.error('The live app did not say where its database is, so nothing was checked.'); process.exit(2); }

const missing = [];
const ask = async (path, name) => {
  const answer = JSON.parse(await text(`${url}/rest/v1/${path}`, { apikey }));
  if (['PGRST205', 'PGRST202'].includes(answer.code)) missing.push(name);
};
await Promise.all([...tables.map((t) => ask(`${t}?select=*&limit=0`, t)), ...functions.map((f) => ask(`rpc/${f}`, `${f}()`))]);
if (missing.length) { console.error(`Missing from the live database: ${missing.sort().join(', ')}. A migration has not been run, or the database has not refreshed its list (notify pgrst, 'reload schema';).`); process.exit(1); }
console.log(`The live database has all ${tables.length} tables and the ${functions.length} functions that can be asked about.`);
