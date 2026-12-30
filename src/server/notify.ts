import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { coachCardPush, demoRequestPush, reminderPush, type PushMessage } from '@/rules/notifications';
import { adminClient } from './admin-client';
import { sendToPerson } from './push';
import { loadToday } from './today-load';

// Sends one waiting notification (stage 5C; design Section 7, "Notifications:
// the three switches, coach cards and the daily reminder"). The database
// queues it (migration 20261202000100_notifications.sql; a demo request to an
// admin, 20261229000100_demo_requests.sql): a coach's card when
// a connected coach adds one, a day's reminder when its time comes. Its
// scheduler hands each to /api/notify-due within seconds, which calls this.
//
// It acts only on a queued row, only once (the row is claimed by marking it
// sent before anything goes out, so a second call sends nothing), and only if
// it is still wanted at that moment: the switch still on; for a card, the
// card still waiting; for a reminder, a workout planned for that day (the
// same rule Home uses for Today) and no workout begun that day.

export type Sender = (userId: string, push: PushMessage, opts: { ttl: number }) => Promise<{ sent: number; failed: string[] }>;

export interface NotifyResult { sent: boolean; reason: string; push?: PushMessage }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A card or a demo request is worth knowing about for a day; a reminder only that morning. */
const TTL = { coach_card: 24 * 3600, reminder: 3600, demo_request: 24 * 3600 } as const;

/** Sends the queued notification `id`, if it is still wanted. */
export async function sendQueuedNotification(id: string, deps: { db?: SupabaseClient; send?: Sender } = {}): Promise<NotifyResult> {
  if (!UUID.test(id)) return { sent: false, reason: 'not found' };
  const db = deps.db ?? adminClient();
  const send = deps.send ?? sendToPerson;
  // Claim it: marked sent now, so it goes out once even if called twice.
  const { data: rows, error } = await db.from('notifications').update({ sent_at: new Date().toISOString() })
    .eq('id', id).is('sent_at', null).select('id, user_id, kind, ref');
  if (error) throw new Error('notification claim: ' + error.message);
  const row = rows?.[0] as { id: string; user_id: string; kind: 'coach_card' | 'reminder' | 'demo_request'; ref: string } | undefined;
  if (!row) return { sent: false, reason: 'already sent or not found' };

  const done = async (r: NotifyResult) => {
    await db.from('notifications').update({ result: r.reason }).eq('id', row.id);
    return r;
  };

  const { data: p } = await db.from('profiles').select('notify_coach_cards, reminder_on, account_status, is_admin')
    .eq('id', row.user_id).maybeSingle();
  if (!p || p.account_status !== 'active') return done({ sent: false, reason: 'account not active' });

  let push: PushMessage;
  if (row.kind === 'coach_card') {
    if (!p.notify_coach_cards) return done({ sent: false, reason: 'coach cards are switched off' });
    const { data: card } = await db.from('proposals').select('id, source, kind, status, summary_lines')
      .eq('id', row.ref).eq('user_id', row.user_id).maybeSingle();
    if (!card || card.source === 'planner') return done({ sent: false, reason: 'not a coach card' });
    if (card.status !== 'pending') return done({ sent: false, reason: 'card already decided' });
    push = coachCardPush(card as { id: string; source: string; kind: string; summary_lines: string[] });
  } else if (row.kind === 'demo_request') {
    if (!p.is_admin) return done({ sent: false, reason: 'not an admin now' });
    const { data: r } = await db.from('demo_requests').select('id, user_id, name, muscle, equipment, status').eq('id', row.ref).maybeSingle();
    if (!r || r.status !== 'waiting') return done({ sent: false, reason: 'request already decided or gone' });
    const { data: asker } = await db.from('profiles').select('display_name').eq('id', r.user_id).maybeSingle();
    push = demoRequestPush(r as { id: string; name: string; muscle: string; equipment: string }, (asker?.display_name as string | undefined) ?? 'someone');
  } else {
    if (!p.reminder_on) return done({ sent: false, reason: 'the daily reminder is switched off' });
    if (!DAY.test(row.ref)) return done({ sent: false, reason: 'not a day' });
    // Any workout begun that day (running or finished) means it has been started.
    const { data: begun } = await db.from('sessions').select('id').eq('user_id', row.user_id).eq('local_date', row.ref).limit(1);
    if (begun?.length) return done({ sent: false, reason: 'a workout was already started that day' });
    const today = await loadToday(db, row.ref, row.user_id);
    if (!today.workout) return done({ sent: false, reason: 'no workout planned that day' });
    push = reminderPush(today.workout.name);
  }

  const r = await send(row.user_id, push, { ttl: TTL[row.kind] });
  return done({
    sent: r.sent > 0,
    reason: `sent to ${r.sent} phone(s)` + (r.failed.length ? `; failed: ${r.failed.join(', ')}` : ''),
    push,
  });
}
