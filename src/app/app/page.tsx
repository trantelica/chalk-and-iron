import { redirect } from 'next/navigation';
import { signInPath } from '@/lib/return-path';
import Link from 'next/link';
import { serverClient } from '@/lib/supabase/server';
import { HomeActions } from './home-actions';
import { ProposalCards } from '@/components/proposal-cards';
import { trainingDay, addDays, mondayOf } from '@/rules/days';
import { checkInWeeks, checkInLine } from '@/rules/checkins';
import { demoCards, type AskedDemo } from '@/rules/demo-requests';
import { OpenCoachLink } from '@/components/coach-guide';
import { safeCoachLink } from '@/rules/coach-intake';
import { SetupPanel } from '@/components/setup-panel';
import { loadToday } from '@/server/today';
import type { DayState } from '@/rules/today';
import { TimeZoneNotice } from '@/components/time-zone-notice';
import { WeekStrip } from '@/components/week-strip';
import { StartCampaign } from '@/components/start-campaign';
import { readyToStart } from '@/rules/campaign-run';
import { PageReady } from '@/components/page-ready';
import { IntroHome } from '@/components/intro-home';
import { HomeUpdate } from '@/components/home-update';
import { readIntroFacts } from '@/lib/intro';

const STATE: Record<DayState, string> = { done: 'Done', missed: 'Missed', today: 'Today', upcoming: '', rest: 'Rest', off: '' };

// The phone's home screen (spec Section 5): the Today panel with today's
// workout and its Start button, pending coach proposals, the campaign week at
// a glance, and Start another workout. Today's workout comes from a day sent
// to the phone or the active campaign (src/rules/today.ts); both are made in
// the planner (Phase 3) or by the coach (Phase 4).
export default async function PhoneHome() {
  const supabase = await serverClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(signInPath('/app'));
  // Everything that does not need the person's time zone is read together with the profile (which holds it).
  const [{ data: p }, { data: running }, { data: camps }, { data: shifts }, introFacts] = await Promise.all([
    supabase
      .from('profiles')
      .select('display_name, is_admin, reset_notice_at, delete_requested_at, time_zone, coach_link, setup_done')
      .maybeSingle(),
    // The button follows the state: Resume when a workout is running, Start otherwise (Nathan, 19 Nov).
    supabase.from('sessions').select('workout_name').eq('status', 'active').maybeSingle(),
    supabase.from('campaigns').select('id, name, status, created_at, start_date, week_count').in('status', ['draft', 'active']),
    supabase.from('campaign_shifts').select('campaign_id, blank_week_starts_on'),
    // What the tour and tips decide from; if it cannot be read, the phone falls back to its own copy.
    readIntroFacts(supabase).catch(() => null),
  ]);
  if (!p) {
    return (
      <main className="page">
        <h1>Chalk and Iron</h1>
        <div className="error">This account can&apos;t be opened right now. It may have been deactivated, or its sign-in reset. Ask your admin.</div>
        <HomeActions />
      </main>
    );
  }
  const timeZone = (p as { time_zone?: string }).time_zone ?? 'America/Denver';
  const date = trainingDay(new Date(), timeZone);
  const ready = readyToStart(
    (camps ?? []) as { id: string; name: string; status: string; created_at: string; start_date: string; week_count: number }[],
    date,
    (shifts ?? []) as { campaign_id: string; blank_week_starts_on: string }[],
  );
  // Today's workout and the weeks the coach read the weekly summary (spec Section 5, Home): marks and the count in a row.
  const [today, { data: marks }, { data: asked }] = await Promise.all([
    loadToday(supabase, date),
    supabase.from('weekly_checkins').select('week_start').gte('week_start', addDays(mondayOf(date), -7 * 60)),
    // Requests for form demos waiting for an admin (docs/FORM_DEMOS.md Section 5).
    p.is_admin ? supabase.rpc('admin_demo_requests') : { data: null },
  ]);
  const demosWaiting = demoCards((asked ?? []) as AskedDemo[]).filter((d) => d.waiting).length;
  const checkInStarts = (marks ?? []).map((m) => m.week_start as string);
  const checkLine = checkInLine(checkInStarts, date);
  const coachLink = safeCoachLink((p as { coach_link?: string | null }).coach_link);
  const checkWeeks = checkInWeeks(checkInStarts, date);
  const ids = today.workout?.items.map((i) => i.exerciseId) ?? [];
  const { data: named } = ids.length ? await supabase.from('exercises').select('id, name').in('id', ids) : { data: [] };
  const names = ids.map((id) => (named ?? []).find((x) => x.id === id)?.name as string | undefined).filter(Boolean) as string[];
  const dayText = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
  const w = today.workout;
  const c = today.campaign;
  return (
    <main className="page">
      <h1>Chalk and Iron</h1>
      {p.reset_notice_at && (
        <HomeActions
          notice={
            <>
              <div>Welcome back. Your sign-in was reset.</div>
              <div><strong>Action required: reconnect your coach.</strong></div>
              <div className="notice-detail">
                The reset disconnected ChatGPT or Claude. Open your coach app&apos;s connector settings, find Chalk and Iron, and connect it again.
              </div>
            </>
          }
        />
      )}
      <TimeZoneNotice userId={auth.user.id} accountZone={timeZone} />
      {p.delete_requested_at && (
        <div className="notice">Your account is set to be deleted. <Link href="/planner/account">Cancel deletion</Link></div>
      )}
      <div className="display">Hi, {p.display_name}</div>
      {/* The way to the other screens sits at the top, under the greeting and above any waiting card, so it never moves (Nate, 11 Dec). */}
      <nav className="row screens" aria-label="Screens">
        <Link className="btn link-btn" href="/planner" data-intro="nav-planner">Planner</Link>
        <Link className="btn link-btn" href="/app/settings" data-intro="nav-settings">Settings</Link>
        <Link className="btn link-btn" href="/planner/account">Account</Link>
        {p.is_admin && <Link className="btn link-btn" href="/planner/admin">Admin{demosWaiting > 0 && <span className="badge" aria-label={`${demosWaiting} waiting`}>{demosWaiting}</span>}</Link>}
      </nav>
      <SetupPanel />
      {/* A card waiting for a decision sits above Today, so it cannot be missed (Nate, 21 Nov). */}
      <ProposalCards className="panel cards inbox-top" />
      {ready && <StartCampaign id={ready.draft.id} name={ready.draft.name} running={ready.running} timeZone={timeZone} />}
      <section className="panel today" aria-label="Today" data-intro="today">
        <div className="lab">Today · {dayText}</div>
        {running ? (
          <>
            <div className="display big">{running.workout_name}</div>
            <div className="muted">In progress.</div>
            <Link className="btn primary link-btn" href="/app/workout">Resume {running.workout_name}</Link>
            <div className="muted small-text resume-note">Finish this workout to start another.</div>
          </>
        ) : w ? (
          <>
            <div className="display big">{w.name}</div>
            <div className="muted">
              {w.items.length} exercise{w.items.length === 1 ? '' : 's'}{names.length ? `: ${names.slice(0, 4).join(', ')}${names.length > 4 ? ', and more' : ''}` : ''}
            </div>
            {today.doneToday
              ? <div className="accent-text">Done today.</div>
              : <Link className="btn primary link-btn" href="/app/workout?start=today">Start {w.name}</Link>}
          </>
        ) : (
          <div className="muted">
            {!c && ((p as { setup_done?: string[] }).setup_done ?? []).includes('no_coach')
              ? 'Nothing planned yet. Build a workout or campaign in the planner on a computer, or start another workout below.'
              : !c && !((p as { setup_done?: string[] }).setup_done ?? []).includes('plan')
              ? 'Nothing planned yet. Your coach makes your plans, and connecting it takes a computer: see step 3 of Get set up (Settings > Show setup steps brings it back).'
              : c ? 'Nothing planned today: a rest day in your campaign.' : 'No workout planned for today. Planned days arrive with the planner and your coach.'}
          </div>
        )}
        {!running && <Link className={`btn link-btn ${!w || today.doneToday ? 'primary' : ''}`} href="/app/workout" data-intro="start-other">Start another workout</Link>}
        <Link className="btn link-btn" href="/app/cardio" data-intro="log-cardio">Log cardio</Link>
      </section>
      {c && (
        <section className="panel" aria-label="This week">
          <div className="lab">{c.name}{c.week ? ` · Week ${c.week} of ${c.weekCount}` : ''}</div>
          {c.lastWeek && (
            <div className="notice" role="note" aria-label="Last week of your campaign">
              <div>This is the last week of {c.name}. Ask your coach in ChatGPT or Claude for the next campaign.</div>
              <OpenCoachLink link={coachLink} />
            </div>
          )}
          <WeekStrip label="This week" focus={date}>
            {c.days.map((d) => (
              <div key={d.date} className={`wk-day ${d.alsoDone.length || (d.state === 'done' && !d.doneOn) ? 'done' : d.state === 'off' ? 'off' : ''} ${d.isToday ? 'is-today' : ''}`} data-focus={d.isToday ? 'true' : undefined}>
                <b>{d.label}</b>
                {/* What was done that day comes first, then that day's own plan (Nate, 25 Dec). */}
                {d.alsoDone.map((name, i) => (
                  <div key={i} className="wk-item done"><span className="wk-name">{name}</span><span className="lab">{STATE.done}</span></div>
                ))}
                {(d.workout || !d.alsoDone.length) && (
                  <div className={`wk-item ${d.doneOn ? 'moved' : d.state}`}>
                    <span className="wk-name">{d.state === 'off' ? '' : d.workout ?? 'Rest'}</span>
                    <span className="lab">{d.doneOn ? `Done ${d.doneOn}` : STATE[d.state]}</span>
                  </div>
                )}
              </div>
            ))}
          </WeekStrip>
        </section>
      )}
      <section className="panel" aria-label="Input from Coach summary" data-intro="coach-panel">
        <div className="lab">Input from Coach</div>
        <div>{today.pendingProposals ? `${today.pendingProposals} waiting for your decision, at the top of this screen.` : 'Nothing waiting.'}</div>
        <div className="muted">Days sent from the planner and your coach&apos;s cards arrive here.</div>
        <Link className="btn link-btn" href="/app/coach">Open the Coach screen</Link>
      </section>
      {checkInStarts.length > 0 && (
        <section className="panel" aria-label="Weekly check-ins">
          <div className="lab">Weekly check-ins</div>
          <div className="ci-weeks">
            {checkWeeks.map((w) => (
              <div key={w.weekStart} className={`ci-week ${w.marked ? 'done' : ''} ${w.isThisWeek ? 'this-week' : ''}`} aria-label={`${w.title}: ${w.isThisWeek ? 'not over yet' : w.marked ? 'checked in' : 'no check-in'}`}>
                <b>{w.title}</b>
                {w.isThisWeek ? <span>not over yet</span> : <span className="ci-mark">{w.marked ? '✓' : '–'}</span>}
              </div>
            ))}
          </div>
          <div>{checkLine}</div>
          <div className="muted">A week gets its tick when your coach reads that week&apos;s summary. Only finished weeks count.</div>
        </section>
      )}
      <HomeActions passkeyCheck />
      <IntroHome userId={auth.user.id} facts={introFacts} coachLink={coachLink} />
      <HomeUpdate />
      <PageReady />
    </main>
  );
}
