'use client';
// The Workout complete screen (spec Section 6, "The workout is finished"): one
// of the skin's three summaries on the first screen, then what the workout
// earned and every set below it. The choice is random, never the same twice in
// a row, and kept, so coming back to the same workout shows the same one.
import { useEffect, useMemo, useRef, useState } from 'react';
import '@/styles/summary.css';
import { ShowUnitToggle } from '@/components/show-unit-toggle';
import { keyFor, readStore, writeStore } from '@/lib/phone-store';
import type { History, Session } from '@/rules/session';
import {
  amountNumber, amountText, buildSummary, headline, lastLine, measureName, rememberSummary, setText, skinOf, smallPrint, wins,
  type SceneId, type Summary, type SummaryMemory,
} from '@/rules/summary';
import type { WeightUnit } from '@/rules/units';
import { Kit } from './kit';
import { loadScene } from './scenes';

/** How long a summary's code may take to arrive before the plain one stands in. */
const WAIT_MS = 2500;

export function WorkoutSummary({ s, history, userId, unit, onUnit, syncLine, onDone, onReopen }: {
  s: Session; history: History; userId: string;
  unit: WeightUnit; onUnit: (u: WeightUnit) => void;
  syncLine: React.ReactNode;
  onDone: () => void;
  /** Null once the workout is too old to reopen. */
  onReopen: (() => void) | null;
}) {
  const [{ facts, scene }] = useState(() => {
    const skin = skinOf(document.documentElement.dataset.skin);
    const key = keyFor(userId, 'summary');
    const memory = rememberSummary(s, skin, readStore<SummaryMemory | null>(key, null), history);
    writeStore(key, memory);
    return { facts: memory.facts, scene: memory.scene[skin]! };
  });
  const d = useMemo(() => buildSummary(s, facts), [s, facts]);
  const more = useRef<HTMLElement>(null);
  // Whether the details, not the summary, fill the screen.
  const [below, setBelow] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
    const seen = new IntersectionObserver(([e]) => setBelow(e.isIntersecting), { rootMargin: '0px 0px -50% 0px' });
    if (more.current) seen.observe(more.current);
    return () => seen.disconnect();
  }, []);

  return (
    <main className="phone sum" data-summary={scene}>
      <h1 className="sum-heard"><span>Workout complete</span>: {d.name}</h1>
      <p className="sum-heard" data-testid="summary-total">{`${amountText(d.total, d.measure, unit)}`}</p>
      <First d={d} unit={unit} scene={scene} />
      <section className="sum-more" ref={more}>
        {s.finishReason === 'auto' && <p className="muted">This workout finished by itself after 30 minutes with nothing logged. It ends at your last logged step.</p>}
        <div className="sum-head"><h2>What you earned</h2><ShowUnitToggle unit={unit} userId={userId} onChange={onUnit} /></div>
        {d.done === 0 ? <p className="muted">No sets were logged in this workout.</p> : (
          <ul className="sum-wins">
            {wins(d, unit).map((w) => (
              <li key={`${w.kind}-${w.title}`} className={w.kind}>
                <b>{w.title}</b><span className="sum-value">{w.value}</span>
                <span className="sum-note">{w.note}</span><span className="sum-was">{w.was}</span>
              </li>
            ))}
          </ul>
        )}
        <h2>Every set</h2>
        {d.exercises.map((e) => (
          <div key={e.key} className="sum-ex">
            <div className="sum-ex-name"><b>{e.name}</b><span>{e.sets.length ? amountText(e.amount, e.measure, unit) : 'Not reached'}</span></div>
            {e.sets.length > 0 && (
              <ul className="sum-sets">
                {e.sets.map((x) => <li key={x.id} className={x.warm ? 'warm' : x.record ? 'record' : undefined}>{setText(x, unit)}{x.warm ? ' warm-up' : ''}</li>)}
              </ul>
            )}
          </div>
        ))}
        {onReopen && <button className="btn" onClick={onReopen}>Reopen workout</button>}
      </section>
      <div className="sum-act">
        {syncLine}
        <div className="row">
          <button className="btn" onClick={() => {
            const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
            if (below) window.scrollTo({ top: 0, behavior }); else more.current?.scrollIntoView({ behavior });
          }}>{below ? 'Back up' : 'Details'}</button>
          <button className="btn primary grow" onClick={onDone}>Done</button>
        </div>
      </div>
    </main>
  );
}

/** The first screen: the summary itself, or a plain one when it cannot be drawn. */
function First({ d, unit, scene }: { d: Summary; unit: WeightUnit; scene: SceneId }) {
  const box = useRef<HTMLDivElement>(null);
  const kit = useRef<Kit | null>(null);
  const [plain, setPlain] = useState(d.done === 0);
  // The scene draws the workout as it was when the screen opened; a later answer from the account changes only the lists below.
  const [drawn] = useState(d);
  const unitNow = useRef(unit);
  useEffect(() => {
    unitNow.current = unit;
    // An error thrown here would replace the whole screen with the error page; the plain summary stands in instead.
    try { kit.current?.setUnit(unit); } catch (why) { console.error(why); setPlain(true); }
  }, [unit]);

  useEffect(() => {
    if (plain || !box.current) return;
    const el = box.current;
    let gone = false;
    let mine: Kit | null = null;
    const giveUp = (why: unknown) => {
      if (gone) return;
      gone = true;
      console.error(why);
      mine?.end();
      setPlain(true);
    };
    const timer = setTimeout(() => giveUp('The summary took too long to load'), WAIT_MS);
    (async () => {
      const [draw] = await Promise.all([loadScene(scene), fontsReady()]);
      if (gone) return;
      clearTimeout(timer);
      mine = new Kit(el, drawn, unitNow.current);
      kit.current = mine;
      await draw(mine);
    })().catch(giveUp);
    return () => { gone = true; clearTimeout(timer); mine?.end(); kit.current = null; };
  }, [plain, scene, drawn]);

  if (plain) return <Plain d={d} unit={unit} />;
  return <div ref={box} className={`sum-first s-${scene}`} data-testid="summary-scene" />;
}

/** A canvas draws in whatever font is loaded, so the skin's own must be in first. */
async function fontsReady() {
  const css = getComputedStyle(document.documentElement);
  await Promise.all([`400 20px ${css.getPropertyValue('--display-font')}`, `700 20px ${css.getPropertyValue('--display-font')}`, `700 20px ${css.getPropertyValue('--body-font')}`]
    .map((f) => document.fonts.load(f).catch(() => [])));
}

function Plain({ d, unit }: { d: Summary; unit: WeightUnit }) {
  return (
    <div className="sum-first sum-plain" data-testid="summary-plain">
      <div className="display">{d.name}</div>
      {d.done > 0 && <div className="display sum-plain-number">{amountNumber(d.total, d.measure, unit)}<small>{measureName(d.measure, unit)}</small></div>}
      <div className="display accent-text">{d.done > 0 ? headline(d) : 'Nothing logged'}</div>
      {d.done > 0 && <p>{lastLine(d, unit)}</p>}
      <p>{smallPrint(d).join(', ')}</p>
    </div>
  );
}
