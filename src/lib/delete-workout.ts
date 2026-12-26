import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Deletes a finished workout for good (Nate, 26 Dec), with the person's own
 * access. Its sets go first, through the one door for changes, so the records
 * of every exercise in it are worked out again; then the workout itself. If the
 * second step fails, an empty workout is left, and Delete can be pressed again.
 * Returns the words to show, or null when it is gone.
 */
export async function deleteWorkout(sb: SupabaseClient, id: string): Promise<string | null> {
  // Read afresh: the phone may have reopened it, or sent a late set, since this screen loaded.
  const now = await sb.from('sessions').select('status').eq('id', id).maybeSingle();
  if (now.error) return now.error.message;
  if (!now.data) return null; // already gone
  if (now.data.status !== 'finished') return 'This workout is running on the phone. Finish it there first, then delete it.';
  const ex = await sb.from('session_exercises').select('id').eq('session_id', id);
  if (ex.error) return ex.error.message;
  const sets = await sb.from('set_logs').select('id').in('session_exercise_id', (ex.data ?? []).map((x) => x.id as string)).is('deleted_at', null);
  if (sets.error) return sets.error.message;
  if (sets.data?.length) {
    const r = await sb.rpc('apply_changes', { p_changes: sets.data.map((s) => ({ id: crypto.randomUUID(), kind: 'set.delete', data: { id: s.id } })) });
    if (r.error) return r.error.message;
    const rejected = (r.data as { rejected?: { reason: string }[] }).rejected;
    if (rejected?.length) return rejected[0].reason;
  }
  // A workout that was split from this one stays, and no longer points at it.
  const split = await sb.from('sessions').update({ split_from_session_id: null }).eq('split_from_session_id', id);
  if (split.error) return split.error.message;
  const gone = await sb.from('sessions').delete().eq('id', id).eq('status', 'finished');
  return gone.error?.message ?? null;
}
