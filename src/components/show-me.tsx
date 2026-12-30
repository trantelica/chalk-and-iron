'use client';
// Show Me (docs/FORM_DEMOS.md): an animated figure doing the lift, which
// muscles work, and a few short cues. Only a lift that passed its review is
// ever shown; any other exercise says it has no demo yet. The 3D code and the
// lift load when this opens. The service worker keeps them, so a demo opened
// once works with no signal.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { momentAt, repSeconds, viewOf, type Lift } from '@/form/lift';
import { DEMOS, demoFor } from '@/form/lifts';
import { LESSONS, lessonFor } from '@/form/lessons';
import { MUSCLE_LABEL, spread } from '@/form/labels';
import type { Spot, Stage } from '@/form/stage';
import { openStage, reduceMotion } from './form-stage';
import { StepByStep } from './lesson';

/** Where someone was in a lesson, so that opening Show Me again in the same workout goes back there. */
export interface LessonPlace { get(): number | null; set(step: number | null): void }

export function ShowMe({ name, admin, muscle, note, ask = null, place, top = null, onClose, closeLabel }: {
  name: string; admin: boolean;
  /** The exercise's main muscle group and the person's own note, for an exercise with no demo. */
  muscle: string; note: string;
  /** Ask for a demo, shown when there is none. */
  ask?: ReactNode;
  place?: LessonPlace;
  /** Shown at the top: the rest countdown, while a rest is running. */
  top?: ReactNode;
  onClose: () => void; closeLabel: string;
}) {
  const slug = demoFor(name, admin);
  const lesson = lessonFor(name, admin);
  const [step, setStep] = useState(() => (lesson && place?.get()) ?? 0);
  const [guided, setGuided] = useState(() => !!lesson && (place?.get() ?? null) !== null);
  // Loaded with the demo, not when its tab is opened, so that it then works with no signal.
  useEffect(() => { if (lesson) LESSONS[lesson]!.load().catch(() => {}); }, [lesson]);
  const onStep = (n: number, last: boolean) => { setStep(n); place?.set(last ? null : n); };
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') close.current(); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); from?.focus?.(); };
  }, []);
  return (
    <div className={`sheet show-me ${guided ? 'guided' : ''}`} role="dialog" aria-modal="true" aria-label={`Show Me: ${name}`} ref={box} tabIndex={-1}>
      <div className="sheet-card">
        <div className="row spread"><button className="btn" onClick={onClose}>‹ {closeLabel}</button>{top}</div>
        {lesson && (
          <div className="row tight show-views" role="group" aria-label="How to see it">
            <button className={`btn ${guided ? '' : 'selected'}`} aria-pressed={!guided} onClick={() => { setGuided(false); place?.set(null); }}>Quick look</button>
            <button className={`btn ${guided ? 'selected' : ''}`} aria-pressed={guided} onClick={() => setGuided(true)}>Step by step</button>
          </div>
        )}
        {lesson && guided ? <StepByStep slug={lesson} start={step} onStep={onStep} /> : slug ? <Demo key={slug} slug={slug} /> : (
          <>
            <div className="display big">{name}</div>
            <div>No form demo yet.</div>
            {muscle && <div><span className="muted">Main muscle: </span>{muscle}</div>}
            {note && <div><span className="muted">Your note: </span>{note}</div>}
            {ask}
          </>
        )}
        {!guided && <button className="btn" onClick={onClose}>{closeLabel}</button>}
      </div>
    </div>
  );
}

function Demo({ slug }: { slug: keyof typeof DEMOS }) {
  const [lift, setLift] = useState<Lift | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    DEMOS[slug].load().then((m) => { if (live) setLift(m.lift); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [slug, tries]);
  if (lift) return <Playing lift={lift} />;
  return (
    <>
      <div className="display big">{DEMOS[slug].name}</div>
      {failed ? (
        <>
          <div role="alert">This demo needs a connection the first time. After that it works with no signal.</div>
          <button className="btn" onClick={() => setTries(tries + 1)}>Try again</button>
        </>
      ) : <div className="muted" role="status">Loading…</div>}
    </>
  );
}

const SLOW = 0.4;

function Playing({ lift }: { lift: Lift }) {
  const all = repSeconds(lift);
  const holder = useRef<HTMLDivElement>(null);
  const mapBox = useRef<HTMLDivElement>(null);
  const mapCanvas = useRef<HTMLCanvasElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const stage = useRef<Stage | null>(null);
  // The clock lives outside React: it moves with every frame.
  const run = useRef({ clock: 0, playing: false, slow: false, dirty: true, seen: true });
  // With Reduce Motion on, it stays still until the person plays it or moves the slider.
  const [playing, setPlaying] = useState(() => !reduceMotion());
  const [slow, setSlow] = useState(false);
  const [az, setAz] = useState(lift.view.az);
  const [phase, setPhase] = useState(0);
  const [state, setState] = useState<'loading' | 'on' | 'cannot' | 'offline'>('loading');
  const [tries, setTries] = useState(0);
  const [map, setMap] = useState<{ w: number; h: number; figure: number; spots: Spot[] } | null>(null);
  const [lit, setLit] = useState<{ main: string; help: string } | null>(null);
  useEffect(() => { Object.assign(run.current, { playing, slow }); }, [playing, slow]);

  useEffect(() => {
    let live = true;
    let frame = 0;
    const host = holder.current!;
    const watchers: { disconnect(): void }[] = [];
    // A canvas of its own each time: one whose drawing was ended cannot be used again.
    const canvas = document.createElement('canvas');
    void (async () => {
      const opened = await openStage(host, canvas, lift);
      if (typeof opened === 'string') { if (live) setState(opened); return; }
      const { stage: s, colors } = opened;
      if (!live) { s.end(); return; }
      stage.current = s;
      setLit({ main: colors.main, help: colors.help });
      host.prepend(canvas);
      setState('on');

      const fit = () => { s.size(host.clientWidth, host.clientHeight, Math.min(2, window.devicePixelRatio || 1)); run.current.dirty = true; };
      const drawMap = () => {
        const w = mapBox.current?.clientWidth ?? 0;
        if (!w || !mapCanvas.current) return;
        const figure = Math.min(330, w - 176); // both figures together, with room for the words on each side
        const h = Math.round(figure / 0.76);
        setMap({ w, h, figure, spots: s.map(lift, mapCanvas.current, figure, h, Math.min(3, window.devicePixelRatio || 1)) });
        run.current.dirty = true;
      };
      let wide = 0;
      const sizes = new ResizeObserver(() => { fit(); if (mapBox.current && mapBox.current.clientWidth !== wide) { wide = mapBox.current.clientWidth; drawMap(); } });
      sizes.observe(host);
      if (mapBox.current) sizes.observe(mapBox.current);
      const eyes = new IntersectionObserver((e) => { run.current.seen = e[e.length - 1].isIntersecting; });
      eyes.observe(host);
      watchers.push(sizes, eyes);

      let last = performance.now();
      const tick = (now: number) => {
        frame = requestAnimationFrame(tick);
        const r = run.current;
        const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
        last = now;
        if (!r.seen) return; // scrolled away: no drawing, so no battery spent
        if (r.playing) { r.clock = (r.clock + dt * (r.slow ? SLOW : 1)) % all; r.dirty = true; if (slider.current) slider.current.value = String((r.clock / all) * 1000); }
        if (!r.dirty) return;
        r.dirty = false;
        const at = momentAt(lift, r.clock);
        s.draw(at.depth, Math.max(1, 1.02 / s.cam.aspect));
        setPhase(at.phase);
      };
      frame = requestAnimationFrame(tick);
    })();
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      for (const w of watchers) w.disconnect();
      stage.current?.end();
      stage.current = null;
      canvas.remove();
    };
  }, [lift, all, tries]);

  const turn = useCallback((to: number) => {
    setAz(to);
    if (stage.current) { stage.current.view.az = to; run.current.dirty = true; }
  }, []);
  const show = (v: Lift['views'][number]) => {
    if (stage.current) stage.current.view = viewOf(lift, v);
    turn(v[1]);
  };
  const drag = useRef<number | null>(null);
  const now = lift.phases[phase];
  const drawn = state === 'on' || state === 'loading';

  return (
    <>
      <div>
        <div className="muted">Showing</div>
        <h2 className="display big show-name">{lift.name}</h2>
        {lift.note && <div>{lift.note}</div>}
      </div>
      <div className="show-top">
        <div className="stack">
          {drawn ? (
            <div className="show-stage">
              <div className="show-phase">{state === 'loading' ? <span>Loading…</span> : <><b className="display">{now.caption}</b><span>{now.cue}</span></>}</div>
              <div
                className="show-figure" ref={holder} role="img" aria-label={`${lift.name}, shown by an animated figure. Drag sideways to turn it.`}
                onPointerDown={(ev) => { drag.current = ev.clientX; ev.currentTarget.setPointerCapture(ev.pointerId); }}
                onPointerMove={(ev) => { if (drag.current === null || !stage.current) return; turn(stage.current.view.az - (ev.clientX - drag.current) * 0.6); drag.current = ev.clientX; }}
                onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
              />
            </div>
          ) : (
            <div role="alert">
              {state === 'cannot' ? 'This browser can’t draw the figure. The written steps still work.' : 'The figure needs a connection the first time. The written steps still work.'}
              {state === 'offline' && <div><button className="btn" onClick={() => { setState('loading'); setTries(tries + 1); }}>Try again</button></div>}
            </div>
          )}
          {drawn && (
            <>
              <div className="row tight show-play">
                <button className="btn primary" onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
                <input
                  ref={slider} type="range" min={0} max={1000} defaultValue={0} aria-label="Move through the rep"
                  onInput={(ev) => { setPlaying(false); run.current.playing = false; run.current.clock = Math.min(0.9999, Number(ev.currentTarget.value) / 1000) * all; run.current.dirty = true; }}
                />
                <button className={`btn ${slow ? 'selected' : ''}`} aria-pressed={slow} onClick={() => setSlow(!slow)}>Slow</button>
              </div>
              <div className="row tight show-views" role="group" aria-label="View">
                {lift.views.map((v) => <button key={v[0]} className={`btn ${az === v[1] ? 'selected' : ''}`} aria-pressed={az === v[1]} onClick={() => show(v)}>{v[0]}</button>)}
              </div>
            </>
          )}
        </div>
        <div className="show-words">
          <p><b>Start easy. Stop if you feel pain.</b></p>
        <ol className="show-steps">
          {lift.steps.map(([title, text], i) => <li key={title} className={drawn && now.step === i ? 'on' : ''}><h3 className="display">{title}</h3>{text}</li>)}
        </ol>
        </div>
      </div>
      <div className="show-top">
        <section>
          <h3 className="display">Muscles worked</h3>
          <div className="show-map" ref={mapBox} style={{ height: map ? Math.max(map.h, ...wordRows(map).map((s) => s.row + 38)) : undefined }}>
            <canvas ref={mapCanvas} aria-hidden="true" hidden={!drawn} style={{ width: map?.figure ?? 0, height: map?.h ?? 0 }} />
            {map && lit && drawn && <MapWords lift={lift} map={map} lit={lit} />}
          </div>
          {lift.mapNote && <p>{lift.mapNote}</p>}
          {!drawn && <div>{[...lift.main, ...lift.help].map((m) => `${MUSCLE_LABEL[m].text} (${roleOf(lift, m).toLowerCase()})`).join(', ')}</div>}
        </section>
        <section className="stack">
          <h3 className="display">Check yourself</h3>
          <p><b>Look for:</b> {lift.lookFor}</p>
          <p><b>Common mistake:</b> {lift.mistake}</p>
          <p className="muted small-text">A general guide. Not sure about your form? A qualified trainer can help.</p>
        </section>
      </div>
    </>
  );
}

type Muscle = Lift['main'][number];
const roleOf = (lift: Lift, m: Muscle) => (lift.main.includes(m) ? 'Main' : lift.steady?.includes(m) ? 'Holds steady' : 'Helps');

/** Where each muscle's name goes: the front figure's down the left, the back figure's down the right. */
function wordRows({ w, figure, spots }: { w: number; figure: number; spots: Spot[] }) {
  const left = (w - figure) / 2;
  const inset = 88 + Math.max(0, left - 150);
  return [false, true].flatMap((back) => {
    const edge = back ? w - inset : inset;
    const own = spots.filter((s) => s.back === back && MUSCLE_LABEL[s.muscle].back === back).map((s) => ({ ...s, x: left + s.x }));
    return spread(own, 56, edge).map((s) => ({ ...s, edge }));
  });
}

/** Each lit muscle's name beside the figure, with a line to it. */
function MapWords({ lift, map, lit }: { lift: Lift; map: { w: number; h: number; figure: number; spots: Spot[] }; lit: { main: string; help: string } }) {
  const words = wordRows(map);
  return (
    <>
      <svg width={map.w} height={Math.max(map.h, ...words.map((s) => s.row + 38))} aria-hidden="true">
        {words.map((s) => <g key={s.muscle}><path d={`M${s.edge} ${s.row}L${s.x} ${s.y}`} /><circle cx={s.x} cy={s.y} r="3" /></g>)}
      </svg>
      {words.map((s) => (
        <div key={s.muscle} className="show-word" style={{ top: s.row, color: lift.main.includes(s.muscle) ? lit.main : lit.help, ...(s.back ? { left: s.edge + 6 } : { right: map.w - s.edge + 6, textAlign: 'right' as const }) }}>
          {MUSCLE_LABEL[s.muscle].text}<small>{roleOf(lift, s.muscle)}</small>
        </div>
      ))}
    </>
  );
}
