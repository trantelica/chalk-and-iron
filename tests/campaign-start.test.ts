// Starting a campaign run (src/lib/campaign-start.ts): the one routine behind
// the planner's Start and Home's Start today. Driven with a stand-in database
// that records each request and can fail any one of them.
import { describe, expect, it } from 'vitest';
import { startCampaignRun, type CampaignDb } from '../src/lib/campaign-start';

type Call = { table: string; op: string; values?: Record<string, unknown>; filters: string[] };

function fakeDb(failAt?: (c: Call) => boolean) {
  const calls: Call[] = [];
  const query = (call: Call) => {
    const q = {
      eq: (col: string, v: unknown) => { call.filters.push(`${col}=${String(v)}`); return q; },
      in: (col: string, v: unknown[]) => { call.filters.push(`${col} in ${v.join(',')}`); return q; },
      then: (ok: (a: { error: { message: string } | null }) => unknown) => {
        calls.push(call);
        return Promise.resolve({ error: failAt?.(call) ? { message: 'Failed to fetch' } : null }).then(ok);
      },
    };
    return q;
  };
  const db = {
    from: (table: string) => ({
      update: (values: Record<string, unknown>) => query({ table, op: 'update', values, filters: [] }),
      delete: () => query({ table, op: 'delete', filters: [] }),
    }),
  } as unknown as CampaignDb;
  return { db, calls };
}

const run = { id: 'new', startDate: '2026-12-21', endsId: 'old', fresh: false, dayIds: [], hasShifts: false };

describe('starting a campaign run', () => {
  it('ends the old campaign first, then sets the new one running from the date given', async () => {
    const { db, calls } = fakeDb();
    expect(await startCampaignRun(db, run)).toEqual({ started: true, error: null });
    expect(calls.map((c) => [c.table, c.op, c.values, c.filters])).toEqual([
      ['campaigns', 'update', { status: 'finished' }, ['id=old', 'status=active']],
      ['campaigns', 'update', { status: 'active', start_date: '2026-12-21' }, ['id=new', 'status in draft,finished']],
    ]);
  });

  it('with nothing to end, only starts the new one', async () => {
    const { db, calls } = fakeDb();
    await startCampaignRun(db, { ...run, endsId: null });
    expect(calls).toHaveLength(1);
    expect(calls[0].values).toEqual({ status: 'active', start_date: '2026-12-21' });
  });

  it('a finished campaign starting again: its old changes go before it starts, its old shifts after', async () => {
    const { db, calls } = fakeDb();
    await startCampaignRun(db, { ...run, endsId: null, fresh: true, dayIds: ['d1', 'd2'], hasShifts: true });
    expect(calls.map((c) => `${c.table} ${c.op}`)).toEqual(['campaign_day_overrides delete', 'campaigns update', 'campaign_shifts delete']);
  });

  it('if the new one cannot start, the old one runs again', async () => {
    const { db, calls } = fakeDb((c) => c.values?.status === 'active' && c.filters.includes('id=new'));
    expect(await startCampaignRun(db, run)).toEqual({ started: false, error: 'Failed to fetch' });
    expect(calls.at(-1)).toEqual({ table: 'campaigns', op: 'update', values: { status: 'active' }, filters: ['id=old', 'status=finished'] });
  });

  it('if the old one cannot be ended, nothing else is tried', async () => {
    const { db, calls } = fakeDb((c) => c.values?.status === 'finished');
    expect(await startCampaignRun(db, run)).toEqual({ started: false, error: 'Failed to fetch' });
    expect(calls).toHaveLength(1);
  });
});
