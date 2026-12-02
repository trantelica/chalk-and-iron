import { NextResponse } from 'next/server';
import { sendQueuedNotification } from '@/server/notify';
import { body, fail, str } from '@/server/http';

// Coach-card notifications and the daily reminder (stage 5C; design Section
// 7). Supabase's scheduler hands each queued notification here within seconds
// (migration 20261202000100_notifications.sql). Like /api/rest-due it needs no
// key: it acts only on a notification the database queued, only once, and
// only while it is still wanted (src/server/notify.ts).
export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const id = str((await body(req)).id, 64);
    const r = await sendQueuedNotification(id);
    if (r.reason === 'not found') return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ sent: r.sent, reason: r.reason });
  } catch (e) {
    return fail(e);
  }
}
