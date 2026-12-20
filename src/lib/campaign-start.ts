// Starting a campaign run (Nate, 27 Nov; Home's Start today, 17 and 20 Dec).
// One routine for the planner's Start and Home's Start today, so both do the
// same thing: end the campaign that was running, clear a finished campaign's
// last-run changes, set the new one running from its start date, then clear
// its old shifts.
//
// The database has no single request that changes two campaigns at once, so
// the steps run in an order where a connection lost part-way leaves nothing
// broken: if the new campaign cannot be set running, the old one is set
// running again; if even that is lost, the old one is simply finished and
// the new one still waits, so Home shows Start today again.

interface Answer { error: { message: string } | null }
type Query = PromiseLike<Answer> & {
  eq(column: string, value: unknown): Query;
  in(column: string, values: unknown[]): Query;
};
/** The few calls this needs from the Supabase client (a stand-in in the tests). */
export interface CampaignDb {
  from(table: string): {
    update(values: Record<string, unknown>): Query;
    delete(): Query;
  };
}

export interface StartRun {
  /** The campaign to start. */
  id: string;
  /** Its first day: the training day it starts on. */
  startDate: string;
  /** The running campaign this ends, if any. */
  endsId: string | null;
  /** A finished campaign starting again: its last run's changes (overrides) are cleared first. */
  fresh: boolean;
  /** The campaign's day ids, for clearing a finished campaign's overrides. */
  dayIds: string[];
  /** Whether it has shifts left from an earlier run, cleared once it runs. */
  hasShifts: boolean;
}

/**
 * Starts a run. `started` says whether the campaign now runs; `error` is the
 * first problem met, if any (a campaign can be started and still report that
 * its old shifts could not be cleared).
 */
export async function startCampaignRun(db: CampaignDb, run: StartRun): Promise<{ started: boolean; error: string | null }> {
  const fail = (r: Answer) => r.error?.message ?? null;
  // 1. End the running campaign (only if it is still running).
  if (run.endsId) {
    const e = fail(await db.from('campaigns').update({ status: 'finished' }).eq('id', run.endsId).eq('status', 'active'));
    if (e) return { started: false, error: e };
  }
  const rollBack = async () => {
    if (run.endsId) await db.from('campaigns').update({ status: 'active' }).eq('id', run.endsId).eq('status', 'finished');
  };
  // 2. A finished campaign starting again begins from the workouts' own sets and reps.
  if (run.fresh && run.dayIds.length) {
    const e = fail(await db.from('campaign_day_overrides').delete().in('campaign_day_id', run.dayIds));
    if (e) { await rollBack(); return { started: false, error: e }; }
  }
  // 3. Set it running from its start date (never one already running).
  const e = fail(await db.from('campaigns').update({ status: 'active', start_date: run.startDate }).eq('id', run.id).in('status', ['draft', 'finished']));
  if (e) { await rollBack(); return { started: false, error: e }; }
  // 4. Only now clear its old shifts, so a lost connection never leaves a finished campaign without them.
  if (run.hasShifts) {
    const s = fail(await db.from('campaign_shifts').delete().eq('campaign_id', run.id));
    if (s) return { started: true, error: s };
  }
  return { started: true, error: null };
}
