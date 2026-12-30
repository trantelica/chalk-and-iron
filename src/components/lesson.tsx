'use client';
// Step by step, the second tab of Show Me (docs/FORM_DEMOS.md Section 7): the
// lift taught one step at a time, with pointers on the figure. It fits one
// screen, moves on by itself, and stays on a step while someone turns the
// figure. With Reduce Motion on, the figure stays still until they press Play.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Vector3 } from 'three';
import { between, nearest, smooth, viewAt, zoomFor, type Lesson, type Mark, type Step } from '@/form/lesson';
import { LESSONS } from '@/form/lessons';
import type { Slug } from '@/form/lifts';
import type { View } from '@/form/lift';
import type { Stage } from '@/form/stage';
import { notLoaded } from '@/lib/online';
import { openStage, reduceMotion } from './form-stage';

export function StepByStep({ slug, start, onStep }: { slug: Slug; start: number; onStep: (step: number, last: boolean) => void }) {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    LESSONS[slug]!.load().then((m) => { if (live) setLesson(m.lesson); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [slug, tries]);
  if (lesson) return <Player lesson={lesson} start={Math.min(start, lesson.steps.length - 1)} onStep={onStep} />;
  if (!failed) return <div className="muted" role="status">Loading…</div>;
  return <><div role="alert">{notLoaded('This lesson')}</div><button className="btn" onClick={() => setTries(tries + 1)}>Try again</button></>;
}

const GLIDE = 0.9; // seconds between one step's view and the next
const hasRack = (s: Step) => !!s.pose(0).at?.rack;

function Player({ lesson, start, onStep }: { lesson: Lesson; start: number; onStep: (step: number, last: boolean) => void }) {
  const { steps } = lesson;
  const holder = useRef<HTMLDivElement>(null);
  const marks = useRef<SVGSVGElement>(null);
  const bars = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const still = useRef(false);
  // The clock lives outside React: it moves with every frame.
  const run = useRef({ step: start, t: 0, playing: true, glide: 1, from: steps[start].view as View, fade: false, held: false, dirty: true, seen: true });
  const [step, setStep] = useState(start);
  const [playing, setPlaying] = useState(true);
  const [said, setSaid] = useState<{ badge: 'Mistake' | 'Correct' | 'Stuck' | null; caption: string }>({ badge: null, caption: '' });
  const [state, setState] = useState<'loading' | 'on' | 'cannot' | 'offline'>('loading');
  const [tries, setTries] = useState(0);
  const last = steps.length - 1;
  const now = steps[step];
  const tell = useRef(onStep);
  useEffect(() => { tell.current = onStep; });
  useEffect(() => { tell.current(step, step === last); }, [step, last]);

  const play = useCallback((on: boolean) => { run.current.playing = on; run.current.dirty = true; setPlaying(on); }, []);
  const go = useCallback((n: number) => {
    const r = run.current;
    const to = steps[n];
    const from = nearest(stage.current ? { ...stage.current.view } : to.view, to.view);
    // A big turn, the rack coming or going, or a figure that must start somewhere else fades in: swinging round or jumping confuses.
    const [was, will] = [steps[r.step].pose(r.t), to.pose(0)];
    const jumps = was.hip.distanceTo(will.hip) > 0.05 || was.at!.bar.distanceTo(will.at!.bar) > 0.05;
    const fade = jumps || Math.abs(from.az - to.view.az) > 80 || hasRack(steps[r.step]) !== hasRack(to);
    Object.assign(r, { step: n, t: still.current ? to.still : 0, glide: still.current ? 1 : 0, from, fade, held: false, dirty: true });
    setStep(n);
  }, [steps]);

  useEffect(() => {
    let live = true;
    let frame = 0;
    const host = holder.current!;
    const canvas = document.createElement('canvas');
    const watchers: { disconnect(): void }[] = [];
    still.current = reduceMotion();
    if (still.current) { play(false); run.current.t = steps[run.current.step].still; }
    void openStage(host, canvas, lesson.lift).then((opened) => {
      if (typeof opened === 'string') { if (live) setState(opened); return; }
      const s = opened.stage;
      if (!live) { s.end(); return; }
      stage.current = s;
      host.prepend(canvas);
      setState('on');
      const sizes = new ResizeObserver(() => { s.size(host.clientWidth, host.clientHeight, Math.min(2, window.devicePixelRatio || 1)); run.current.dirty = true; });
      sizes.observe(host);
      const eyes = new IntersectionObserver((e) => { run.current.seen = e[e.length - 1].isIntersecting; });
      eyes.observe(host);
      watchers.push(sizes, eyes);

      const draw = () => {
        const r = run.current;
        const is = steps[r.step];
        if (!r.held) s.view = r.glide < 1 && !r.fade ? between(r.from, is.view, smooth(r.glide)) : viewAt(is, r.t);
        canvas.style.opacity = r.glide < 1 && r.fade ? String(smooth(r.glide)) : '1';
        s.show(is.pose(r.t), zoomFor(s.cam.aspect));
        const [w, h] = [host.clientWidth, host.clientHeight];
        const svg = marks.current!;
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
        svg.style.opacity = String(r.held ? 1 : smooth((r.glide - 0.6) / 0.4));
        svg.innerHTML = drawing(is.marks?.(s.rig, r.t) ?? [], s, w, h);
        bars.current!.querySelectorAll<HTMLElement>('i').forEach((b, n) => { b.style.transform = `scaleX(${n < r.step ? 1 : n > r.step ? 0 : Math.min(1, r.t / is.seconds)})`; });
        const next = { badge: is.badge?.(r.t) ?? null, caption: is.caption?.(r.t) ?? '' };
        setSaid((was) => (was.badge === next.badge && was.caption === next.caption ? was : next));
      };
      let before = performance.now();
      const tick = (at: number) => {
        frame = requestAnimationFrame(tick);
        const r = run.current;
        const dt = Math.min(0.1, Math.max(0, (at - before) / 1000));
        before = at;
        if (!r.seen) return;
        if (r.glide < 1) { r.glide = Math.min(1, r.glide + dt / GLIDE); r.dirty = true; } else if (r.playing) { r.t += dt; r.dirty = true; }
        // Someone turning the figure is looking, so the step stays. The last one plays on: it repeats, or rests where it ends.
        if (r.playing && !r.held && r.t >= steps[r.step].seconds && r.step < last) go(r.step + 1);
        if (!r.dirty) return;
        r.dirty = false;
        draw();
      };
      frame = requestAnimationFrame(tick);
    });
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      for (const w of watchers) w.disconnect();
      stage.current?.end();
      stage.current = null;
      canvas.remove();
    };
  }, [lesson, steps, last, go, play, tries]);

  const move = (n: number) => { go(n); if (!still.current) play(true); };
  const press = () => {
    // From the still picture, Play starts the step from its beginning.
    if (!playing && still.current && run.current.t === now.still) run.current.t = 0;
    play(!playing);
  };
  const drag = useRef<number | null>(null);
  const drawn = state === 'on' || state === 'loading';
  return (
    <>
      <div className="lesson-bars" ref={bars} aria-hidden="true">{steps.map((s) => <span key={s.title}><i /></span>)}</div>
      <div>
        <div className="muted small-text">Step {step + 1} of {steps.length}</div>
        <h2 className="display big show-name">{now.title}</h2>
      </div>
      {drawn ? (
        <div className="lesson-stage">
          <div
            className="show-figure" ref={holder} role="img" aria-label={`${now.title}, shown by an animated figure. Drag sideways to turn it.`}
            onPointerDown={(ev) => { drag.current = ev.clientX; ev.currentTarget.setPointerCapture(ev.pointerId); }}
            onPointerMove={(ev) => {
              if (drag.current === null || !stage.current || Math.abs(ev.clientX - drag.current) < 1) return;
              Object.assign(run.current, { held: true, glide: 1, dirty: true });
              stage.current.view.az -= (ev.clientX - drag.current) * 0.6;
              drag.current = ev.clientX;
            }}
            onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
          />
          <svg className="lesson-marks" ref={marks} aria-hidden="true" />
          {state === 'loading' && <div className="lesson-said">Loading…</div>}
          {said.caption && <div className="lesson-said">{said.caption}</div>}
          {said.badge && <div className={`lesson-badge ${said.badge !== 'Correct' ? 'bad' : ''}`}>{said.badge}</div>}
        </div>
      ) : (
        <div role="alert">
          {state === 'cannot' ? 'This browser can’t draw the figure. The written steps still work.' : `${notLoaded('The figure')} The written steps still work.`}
          {state === 'offline' && <div><button className="btn" onClick={() => { setState('loading'); setTries(tries + 1); }}>Try again</button></div>}
        </div>
      )}
      <p className="lesson-text" aria-live="polite">{now.text}</p>
      <div className="lesson-nav">
        <button className="btn" disabled={step === 0} onClick={() => move(step - 1)}>Back</button>
        <button className="btn" disabled={!drawn} onClick={press}>{playing ? 'Pause' : 'Play'}</button>
        <button className="btn primary" onClick={() => move(step === last ? 0 : step + 1)}>{step === last ? 'Start over' : 'Next'}</button>
      </div>
    </>
  );
}

type Spot = readonly [x: number, y: number];
const f = (n: number) => n.toFixed(1);
const to = (p: Spot[]) => `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`;
const words = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** An arrowhead at b, pointing away from a. */
function head(a: Spot, b: Spot, size: number): string {
  const g = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const wing = (turn: number): Spot => [b[0] - size * Math.cos(g + turn), b[1] - size * Math.sin(g + turn)];
  return `<path d="${to([wing(-0.6), b, wing(0.6)])}"/>`;
}
/** The pointers as SVG, where the camera sees them now. */
function drawing(list: Mark[], s: Stage, w: number, h: number): string {
  const px = (p: Vector3): Spot => { const q = p.clone().project(s.cam); return [((q.x + 1) / 2) * w, ((1 - q.y) / 2) * h]; };
  const inside = (y: number) => Math.min(h - 10, Math.max(12, y));
  const near = Math.min(1, h / 380); // in a low box, names sit closer to their spots
  return list.map((m) => {
    if ('dot' in m) {
      const [x, y] = px(m.dot);
      const dot = `<circle class="dot" cx="${f(x)}" cy="${f(y)}" r="4.5"/>`;
      if (!m.label) return dot;
      const side = m.side ?? 1;
      const long = m.label.length * 8 + 8;
      const ly = inside(y + (m.dy ?? 0) * near);
      const lx = side > 0 ? Math.min(w - 20 - long, Math.max(x + 46, w * 0.7)) : Math.max(20 + long, Math.min(x - 46, w * 0.3));
      return `${dot}<path d="${to([[x, y], [lx, ly]])}"/><text x="${f(lx + side * 6)}" y="${f(ly + 5)}" text-anchor="${side > 0 ? 'start' : 'end'}">${words(m.label)}</text>`;
    }
    if ('line' in m) {
      const p = m.line.map(px);
      const label = m.label ? `<text x="${f((p[0][0] + p[1][0]) / 2)}" y="${f(inside(Math.min(p[0][1], p[1][1]) - Math.max(9, (m.up ?? 9) * near)))}" text-anchor="middle">${words(m.label)}</text>` : '';
      return `<path class="${m.dash ? 'dash' : ''}" d="${to(p)}"/>${m.end ? head(p[p.length - 2], p[p.length - 1], 9) : ''}${label}`;
    }
    if ('ring' in m) {
      const [x, y] = px(m.ring);
      const scale = h / (2 * Math.tan(((s.cam.fov / 2) * Math.PI) / 180) * s.cam.position.distanceTo(m.ring));
      return `<circle class="${m.bad ? 'bad' : ''}" cx="${f(x)}" cy="${f(y)}" r="${f(m.r * scale)}"/>`;
    }
    const [a, b] = m.arrow.map(px);
    return `<g class="thick"><path d="${to([a, b])}"/>${head(a, b, 11)}</g>`;
  }).join('');
}
