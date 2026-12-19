import type { ReactNode } from 'react';

// Loading screens (spec Section 5, "Loading and error screens"): shown by each
// route's loading.tsx while the page's server work runs. Each is a quiet
// skeleton in the shape of the real page (same page, panel and row classes),
// with a short line saying what is happening. Only theme tokens are used, so
// they look right in every skin.

const Line = ({ short }: { short?: boolean }) => <div className={`skel skel-line${short ? ' short' : ''}`} />;

function Panel({ lines = 2, children }: { lines?: number; children?: ReactNode }) {
  return (
    <div className="panel" aria-hidden="true">
      <div className="skel skel-lab" />
      {Array.from({ length: lines }, (_, i) => <Line key={i} short={i === lines - 1} />)}
      {children}
    </div>
  );
}

function Status({ text }: { text: string }) {
  return <div className="muted loading-line" role="status">{text}</div>;
}

/** A page with a title row and a few panels: Coach, Settings, Cardio, Account, Admin. */
export function SimpleLoading({ title, back = true, wide = false, text = 'Loading…' }: { title: string; back?: boolean; wide?: boolean; text?: string }) {
  return (
    <main className={`page${wide ? ' wide' : ''}`} aria-busy="true">
      <div className="row spread"><h1>{title}</h1>{back && <div className="skel skel-btn" style={{ width: 88 }} aria-hidden="true" />}</div>
      <Status text={text} />
      <Panel lines={3} />
      <Panel lines={2} />
      <Panel lines={3} />
    </main>
  );
}

/** Home: the greeting, the row of screens, the Today panel, and the panels below it. */
export function HomeLoading() {
  return (
    <main className="page" aria-busy="true">
      <h1>Chalk and Iron</h1>
      <div className="skel skel-line short" aria-hidden="true" />
      <div className="row screens" aria-hidden="true">
        {[0, 1, 2].map((i) => <div key={i} className="skel skel-btn" style={{ flex: '1 1 0' }} />)}
      </div>
      <Status text="Loading…" />
      <section className="panel today" aria-hidden="true">
        <div className="skel skel-lab" />
        <div className="skel skel-big" />
        <Line short />
        <div className="skel skel-btn primary" />
        <div className="skel skel-btn" />
        <div className="skel skel-btn" />
      </section>
      <Panel lines={2}>
        <div className="row" style={{ flexWrap: 'nowrap' }}>{[0, 1, 2, 3].map((i) => <div key={i} className="skel skel-day" style={{ flex: '1 1 0' }} />)}</div>
      </Panel>
      <Panel lines={2} />
    </main>
  );
}

/** The workout screen's chooser, which is its first screen. The running workout is read from this phone's own storage, not from here. */
export function WorkoutLoading() {
  return (
    <main className="page" aria-busy="true">
      <h1>Workout</h1>
      <Status text="Loading your workout…" />
      <div className="skel skel-btn primary" aria-hidden="true" />
      <Panel lines={3} />
      <Panel lines={3} />
    </main>
  );
}

/** The planner: the heading row, the four tabs, and the page under them. */
export function PlannerLoading() {
  return (
    <main className="page wide planner" aria-busy="true">
      <div className="row spread planner-head"><h1>Planner</h1><div className="row tight" aria-hidden="true"><div className="skel skel-btn" style={{ width: 70 }} /><div className="skel skel-btn" style={{ width: 70 }} /></div></div>
      <div className="tabs one-line" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div key={i} className="skel skel-btn skel-tabs" />)}</div>
      <Status text="Loading…" />
      <Panel lines={3} />
      <Panel lines={4} />
    </main>
  );
}
