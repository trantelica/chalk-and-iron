import 'server-only';
import { headers } from 'next/headers';

/**
 * Test hook for the browser tests of the loading and error screens
 * (tests/browser/loading-screens.spec.ts and kept-pages.spec.ts), used by phone
 * Settings, phone Coach and the planner's frame. Only when the test server sets
 * E2E_FAULTS=1, a request carrying the header `x-e2e-fault` is made slow
 * ("slow") or failed ("error"). On the live app the variable is never set,
 * so this does nothing.
 */
export async function e2eFault(): Promise<void> {
  if (process.env.E2E_FAULTS !== '1') return;
  const mode = (await headers()).get('x-e2e-fault');
  if (mode === 'slow') await new Promise((r) => setTimeout(r, 4000));
  if (mode === 'error') throw new Error('Forced test failure');
}
