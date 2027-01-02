// Shared by the Settings and Theming browser tests: register a person, and
// read or change their rows directly (as the other browser tests do).
import type { Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import pg from 'pg';

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const c = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await c.connect();
  try { return (await c.query(text, params)).rows as T[]; } finally { await c.end(); }
}

/** A new account with a stand-in passkey; ends on Home. Returns the email. */
export async function register(page: Page, name: string): Promise<string> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  const code = randomBytes(24).toString('hex');
  await sql(`insert into public.invites (code_hash, purpose, label) values (app.hash_code($1), 'invite', $2)`, [code, name]);
  await page.goto(`/register#code=${code}`);
  const email = `set${Date.now()}${Math.floor(Math.random() * 1e6)}@example.test`;
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Create passkey' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.waitForURL('**/app');
  return email;
}

export const profileRow = async (email: string) =>
  (await sql<Record<string, unknown>>('select * from public.profiles where lower(email) = lower($1)', [email]))[0];
export const coachRow = async (email: string) =>
  (await sql<Record<string, unknown>>('select c.* from public.coach_profiles c join public.profiles p on p.id = c.user_id where lower(p.email) = lower($1)', [email]))[0];

/** A starter lift that has no form demo. When it gets one, name another here. */
export const NO_DEMO = 'Barbell Shrug';
