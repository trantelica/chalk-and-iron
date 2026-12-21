import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The app's server functions run in Cleveland (cle1), next to the Supabase
// database in Ohio (us-east-2). Vercel's default is Virginia (iad1). This
// guards the one line that says so (design Section 15).
describe('vercel.json', () => {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as { regions?: string[] };
  it('runs the server functions in Cleveland, next to the database', () => {
    expect(config.regions).toEqual(['cle1']);
  });
});
