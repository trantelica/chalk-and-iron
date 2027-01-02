// A guided lesson's own checks and release block (docs/FORM_DEMOS.md Section 7).
// data/form-reviews/lessons/<slug>.json is its record; lessons/motion/<slug>.json
// is the lesson as it was reviewed: the figure, the bar and every pointer.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Box3, Line3, PerspectiveCamera, Raycaster, Vector3, type Mesh } from 'three';
import { z } from 'zod';
import { LEN, SIDES, V, at as placed, deg, gripOf, plantedAt, rad, skeleton, type Frames, type Pose } from '@/form/figure';
import { aim, viewAt, zoomFor, type Lesson, type Mark, type Step } from '@/form/lesson';
import { rollerAt } from '@/form/leg-machine';
import { RING, handleAt } from '@/form/handle-station';
import { BELL_FLOOR } from '@/form/lesson-kit';
import { hangsAt, ringOf } from '@/form/rope-station';
import type { Release } from '@/form/lifts';
import { MAY_MOVE, moved, type Motion } from './fingerprint';
import type { Rig } from '@/form/rig';
import { rigFor } from './measure';
import { RecordShape } from './record';

export const LessonShape = z.strictObject({
  name: RecordShape.shape.name,
  claims: RecordShape.shape.brief.shape.claims,
  review: RecordShape.shape.review,
  nate: RecordShape.shape.nate,
});
export type LessonRecord = z.infer<typeof LessonShape>;
const FOLDER = join(import.meta.dirname, '../../data/form-reviews/lessons');
const read = (p: string) => (existsSync(join(FOLDER, p)) ? JSON.parse(readFileSync(join(FOLDER, p), 'utf8')) : null);
export const loadLessonRecord = (slug: string): unknown => read(`${slug}.json`);
export const loadLessonMotion = (slug: string): Motion | null => read(`motion/${slug}.json`);

const EYE = V(2, 1.2, 2);
/** The moments that are kept: spread over the step, and its still picture. */
const moments = (s: Step) => [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1].map((u) => u * s.seconds).concat(s.still);
const pointsOf = (m: Mark): Vector3[] => ('dot' in m ? [m.dot] : 'line' in m ? m.line : 'ring' in m ? [m.ring] : m.arrow);

/** Everything a person reads, the timing, and where each step is seen from. */
export function lessonWords(l: Lesson): string {
  const rig = rigFor(l.lift);
  const said = [l.name, l.lift.main, l.lift.help, l.steps.map((s) => [s.title, s.text, s.seconds, s.still, s.view, s.then ?? null, moments(s).map((t) => {
    rig.place(s.pose(t), EYE);
    return [s.caption?.(t) ?? '', s.badge?.(t) ?? '', (s.marks?.(rig, t) ?? []).map((m) => ({ kind: Object.keys(m)[0], ...m, dot: 0, line: 0, ring: 0, arrow: 0 }))];
  })])];
  rig.dispose();
  return createHash('sha256').update(JSON.stringify(said)).digest('hex');
}
/** Where every joint, hand, the bar and every pointer is, in whole millimeters. */
export function lessonMotion(l: Lesson): Motion {
  const rig = rigFor(l.lift);
  const out: Motion = {};
  // Every piece of the equipment, once: the rack never moves, and the bar is followed below.
  let j = 0;
  rig.place(l.steps[0].pose(0), EYE);
  rig.gear!.root.traverse((o) => { if ((o as Mesh).isMesh) { const b = new Box3().setFromObject(o); out[`piece ${j++}`] = [...b.min.toArray(), ...b.max.toArray()].map((x) => Math.round(x * 1000)); } });
  l.steps.forEach((s, i) => moments(s).forEach((t) => {
    const p = s.pose(t);
    rig.place(p, EYE);
    const note = (name: string, v: Vector3) => (out[`${i + 1} ${name}`] ??= []).push(...v.toArray().map((x) => Math.round(x * 1000)));
    for (const [name, f] of Object.entries(rig.F)) note(name, f.o);
    for (const k of ['L', 'R'] as const) note(`hand ${k}`, rig.hands[k].root.position);
    for (const [name, v] of Object.entries(p.at ?? {})) note(name, v);
    (s.marks?.(rig, t) ?? []).flatMap(pointsOf).forEach((v) => note('pointer', v));
    if (p.brace) note('brace', V(p.brace, 0, 0));
    if (p.arm.L.loose || p.arm.R.loose) note('fingers', V(p.arm.L.loose ?? 0, p.arm.R.loose ?? 0, 0));
  }));
  rig.dispose();
  return out;
}

/**
 * How deep the bar is in the head, trunk or legs, in millimeters: how far it must
 * back away, straight out from the chest, before its middle touches nothing.
 * Where it rests on the body it presses a little into the muscle, as in the lift itself.
 */
function barDepth(rig: Rig, bar: Vector3, half: number): number {
  const ray = new Raycaster();
  const parts = [rig.skull, ...rig.tubes.filter((t) => !/arm|wrist|biceps|triceps|shoulder/.test(t.part)).map((t) => t.mesh)];
  for (const mesh of parts) { mesh.geometry.computeBoundingSphere(); mesh.updateMatrixWorld(true); }
  const out = Math.sign(bar.clone().sub(rig.F.C.o).dot(rig.F.C.z)) || 1;
  for (let mm = 0; mm < 200; mm += 4) {
    ray.set(bar.clone().addScaledVector(rig.F.C.z, (out * mm) / 1000).setX(-0.5), V(1, 0, 0));
    if (!ray.intersectObjects(parts, false).some((h) => Math.abs(h.point.x) < half)) return mm;
  }
  return 200;
}

/** Whether any of the bar, almost out to its surface, is in the head, trunk or legs. Once the hands are off, something else holds it, so nothing may press into it: 2 mm is let through as a touch. */
function barTouches(rig: Rig, bar: Vector3, half: number): boolean {
  const ray = new Raycaster();
  const parts = [rig.skull, ...rig.tubes.filter((t) => !/arm|wrist|biceps|triceps|shoulder/.test(t.part)).map((t) => t.mesh)];
  for (const mesh of parts) { mesh.geometry.computeBoundingSphere(); mesh.updateMatrixWorld(true); }
  return Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6).some((a) => {
    ray.set(bar.clone().add(V(0, 0.0125 * Math.cos(a), 0.0125 * Math.sin(a))).setX(-0.5), V(1, 0, 0));
    return ray.intersectObjects(parts, false).some((h) => Math.abs(h.point.x) < half);
  });
}

/** How far a step's mistake shows, by its title, and the least that can be seen on a phone. A step that shows one must be here. */
/** How far along a dumbbell's length, or just inside its rim, is in the head, trunk or legs: 0, or the share of the lines through it that hit. */
function bellInside(rig: Rig, middle: Vector3, end: Vector3): number {
  const ray = new Raycaster();
  const parts = [rig.skull, ...rig.tubes.filter((t) => !/arm|wrist|biceps|triceps|shoulder|collarbone/.test(t.part)).map((t) => t.mesh)];
  for (const mesh of parts) { mesh.geometry.computeBoundingSphere(); mesh.updateMatrixWorld(true); }
  const way = end.clone().sub(middle).normalize();
  const side = way.clone().cross(Math.abs(way.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0)).normalize();
  const up = way.clone().cross(side);
  // Its heads may press a little into the muscle they rest on.
  const starts = [V(0, 0, 0), ...Array.from({ length: 6 }, (_, i) => side.clone().multiplyScalar(0.044 * Math.cos((i * Math.PI) / 3)).addScaledVector(up, 0.044 * Math.sin((i * Math.PI) / 3)))];
  let hit = 0;
  for (const s of starts) { ray.set(middle.clone().add(s).addScaledVector(way, -0.112), way); ray.far = 0.224; if (ray.intersectObjects(parts, false).length) hit++; }
  return hit / starts.length;
}

/** Here the muscle closes round the bar on purpose. */
const CLOSES_IN = ['Make a shelf'];
const lean = (f: Frames['P']) => deg(Math.atan2(f.y.z, f.y.y));
const MISTAKES: Record<string, { least: number; much(F: Frames, p: Pose): number }> = {
  'Knees follow toes': { least: 0.05, much: (F, p) => p.leg.L.ankle.x - p.leg.R.ankle.x - (F.SL.o.x - F.SR.o.x) },
  'Rounding your back': { least: 20, much: (F) => lean(F.C) - lean(F.P) },
  'Elbow position': { least: 70, much: (F) => { const a = F.AL.o.clone().sub(F.UL.o); return deg(a.angleTo(F.C.y.clone().negate())); } },
  'Bending your knees': { least: 35, much: (F) => 165 - deg(F.TL.o.clone().sub(F.SL.o).angleTo(F.FL.o.clone().sub(F.SL.o))) },
  'Going too deep': { least: 0.08, much: (F) => 0.43 - F.AL.o.y },
  'Knee falling in': { least: 0.05, much: (F, p) => p.leg.L.ankle.x - F.SL.o.x },
  'Lifting your hips': { least: 0.07, much: (F) => F.P.o.y - 0.568 },
  'Arching your back': { least: 20, much: (F) => lean(F.P) - lean(F.C) },
  'Hips curling up': { least: 18, much: (F) => lean(F.C) - lean(F.P) },
  'Heaving it up': { least: 20, much: (F) => 58 - lean(F.C) },
  'Dropping too deep': { least: 0.07, much: (F) => F.AL.o.y - F.UL.o.y },
  'Kicking or swinging': { least: 30, much: (F) => { const t = F.SL.o.clone().sub(F.TL.o); return deg(Math.atan2(t.z, -t.y)) - 12; } },
  'Squatting it': { least: 15, much: (F) => 125 - deg(F.TL.o.clone().sub(F.SL.o).angleTo(F.FL.o.clone().sub(F.SL.o))) },
  'Lifting with your arms': { least: 40, much: (F, p) => 180 - deg(F.UL.o.clone().sub(F.AL.o).angleTo(p.arm.L.hand.clone().sub(F.AL.o))) },
  'Swinging it down': { least: 18, much: (F) => -14 - lean(F.C) },
  'Gripping too close': { least: 0.15, much: (F, p) => F.UL.o.x - F.UR.o.x - (p.arm.L.hand.x - p.arm.R.hand.x) },
  'Elbows spreading wide': { least: 0.12, much: (F) => F.AL.o.x - F.UL.o.x },
  'Swinging your legs': { least: 10, much: (F, p) => deg(Math.atan2(F.P.o.z - p.at!.bar.z, p.at!.bar.y - F.P.o.y)) },
  'Rocking': { least: 18, much: (F) => Math.abs(lean(F.C)) },
  'Twisting': { least: 25, much: (F) => Math.abs(deg(Math.asin(F.C.x.y))) },
  'Changing the bend': { least: 40, much: (F, p) => 158 - deg(F.UL.o.clone().sub(F.AL.o).angleTo(p.arm.L.hand.clone().sub(F.AL.o))) },
  'Hips coming up': { least: 0.06, much: (F) => F.P.o.y - 0.658 },
  'Using your knees': { least: 30, much: (F) => 170 - deg(F.TL.o.clone().sub(F.SL.o).angleTo(F.FL.o.clone().sub(F.SL.o))) },
  'Sitting back': { least: 0.12, much: (F) => -0.123 - F.P.o.z },
  'Rocking back': { least: 14, much: (F) => 6 - lean(F.C) },
  'Swinging your elbows': { least: 25, much: (F) => { const a = F.AL.o.clone().sub(F.UL.o); return deg(Math.atan2(a.z, -a.y)) - 9; } },
  // How far the hips are below the straight line from the shoulders to the ankles.
  'Hips sagging': { least: 0.06, much: (F, p) => { const [a, b] = [p.leg.L.ankle, F.UL.o]; return a.y + ((F.TL.o.z - a.z) / (b.z - a.z)) * (b.y - a.y) - F.TL.o.y; } },
  // Past the 40 degrees the lesson sets.
  'Starting too wide': { least: 12, much: (F) => deg(Math.atan2(F.SL.o.x - F.TL.o.x, F.SL.o.z - F.TL.o.z)) - 40 },
  'Letting it turn you': { least: 20, much: (F) => deg(Math.atan2(-F.C.x.z, F.C.x.x)) },
  // With the hands down by the far hip, how much further the chest should have turned.
  'Using only your arms': { least: 35, much: (F, p) => (p.at!.handle.y < 1 ? deg(Math.atan2(-F.C.x.z, F.C.x.x)) + 48 : 0) },
  'Bending your wrists': { least: 25, much: (F, p) => deg(p.arm.L.hand.clone().sub(F.AL.o).angleTo(p.arm.L.knuckles ?? p.arm.L.hand.clone().sub(F.AL.o))) },
  // How far the wrists are above where they lie past the knees.
  'Lifting your forearms': { least: 0.06, much: (_F, p) => (p.arm.L.knuckles ? p.arm.L.hand.y - 0.576 : 0) },
  // How far the thumb side of the handle has turned out to the side.
  'Turning your palms up': { least: 50, much: (_F, p) => deg(Math.asin(Math.min(1, (p.arm.L.thumb?.x ?? 0) / (p.arm.L.thumb?.length() || 1)))) },
  'Swinging your body': { least: 14, much: (F) => -lean(F.C) },
  'Folding at the hips': { least: 30, much: (F) => 180 - deg(F.SL.o.clone().sub(F.TL.o).angleTo(F.UL.o.clone().sub(F.TL.o))) },
  'Sitting your hips back': { least: 35, much: (F) => 180 - deg(F.SL.o.clone().sub(F.TL.o).angleTo(F.UL.o.clone().sub(F.TL.o))) },
  // How far in front of its place, a little behind the body, the right upper arm has swung.
  'Elbow swinging forward': { least: 25, much: (F) => { const a = F.AR.o.clone().sub(F.UR.o); return deg(Math.atan2(a.z, -a.y)) + 18; } },
  // With the elbows half bent, how far the palms have turned from facing up.
  'Turning on the way': { least: 50, much: (F, p) => { const bend = deg(F.UL.o.clone().sub(F.AL.o).angleTo(p.arm.L.hand.clone().sub(F.AL.o))); return bend > 80 && bend < 130 ? 80 - deg(Math.asin(Math.min(1, Math.max(-1, p.arm.L.thumb!.x / p.arm.L.thumb!.length())))) : 0; } },
  'Opening your hip': { least: 25, much: (F) => Math.abs(deg(Math.asin(F.P.x.y))) },
  'Lifting your chest': { least: 15, much: (F) => 88.5 - lean(F.C) },
  'Leaning back': { least: 14, much: (F) => -lean(F.C) },
};

const HZ = 60;
/** The boxes the figure gets on real phones, in pixels: iPhone 15, iPhone SE, and the smallest. */
const BOXES = [[393, 411], [375, 241], [320, 168]];

/** What is wrong with the lesson as it is drawn and written. */
export function lessonProblems(l: Lesson): string[] {
  const bad = new Set<string>();
  const rig = rigFor(l.lift);
  const { hook, uprights = 1, safety, floor, bells, sled, handle, step, rails, roller, half = 0.4, pads, stand, legs, hang, lap, rope, palms, wide, thighs, ground, post, behind } = l.rests;
  const cam = new PerspectiveCamera(30, 1, 0.1, 30);
  const total = l.steps.reduce((a, s) => a + s.seconds + 0.9, -0.9); // with the moves between steps
  if (total > 90) bad.add(`it runs ${Math.round(total)} seconds; 90 is the most (Nate, 29 Dec 2026), and no least: filler is worse than short (1 Jan 2027)`);
  if (new Set(l.steps.map((s) => s.title)).size !== l.steps.length) bad.add('two steps have the same title');
  if (floor !== undefined && Math.abs(floor - 0.225) > 0.002) bad.add('full-size plates are not on the floor when the bar is down');
  for (const [n, s] of l.steps.entries()) {
    const says = (what: string) => bad.add(`${s.title}: ${what}`);
    if (s.title.length > 22) says('its title is too long for one line');
    if (s.text.length > 135) says('its words need more than three lines');
    if (![2, 3].includes(s.text.match(/[.?!]["”]?(?= |$)/g)?.length ?? 0)) says('it needs two or three sentences');
    if (/hold(ing)? your breath/i.test(s.text)) says('tells a beginner to hold their breath');
    if (s.text.split(/\s+/).length > 2.8 * (s.seconds + (n ? 0.9 : 0))) says('there is no time to read its words'); // McEwan, 29 Dec 2026; nothing plays before the first step
    if (s.seconds < 5 || s.seconds > 12 || s.still < 0 || s.still > s.seconds) says('its timing is off');
    const track: Vector3[][] = [];
    let before: Pose | null = null;
    let shown = 0;
    let worst = 0;
    for (let i = 0; i <= Math.round(s.seconds * HZ); i++) {
      const t = i / HZ;
      const p = s.pose(t);
      const F = skeleton(p);
      const bar = p.at!.bar as Vector3 | undefined;
      const pair = bells === undefined ? [] : ([['L', 'left'], ['R', 'right']] as const).filter(([, name]) => p.at![name]).map(([k, name]) => ({ k, middle: p.at![name], end: p.at![`${name} end`] }));
      if (!bar && !pair.length && !(sled && p.at!.plate) && !(handle && p.at!.grip) && !(pads && p.at!.yoke) && !(legs && p.at!.turn) && !((hang || rope) && p.at!.left) && !(wide && p.at!.handle) && !(thighs && p.at!.pads) && !(lap && p.at!.pad) && !(behind && p.at!.handle) && palms === undefined && !ground && !post) says('nothing says where its weight is');
      // A reach the body cannot make comes out as no number at all, which every other check would let through.
      if ([...Object.values(F).map((f) => f.o), ...Object.values(p.at!), p.arm.L.hand, p.arm.R.hand].some((v) => !Number.isFinite(v.x + v.y + v.z))) says('a point is nowhere');
      const wrong = s.badge?.(t) === 'Mistake';
      const holding = bar && !p.at!.free && p.arm.L.hand.distanceTo(bar.clone().setX(p.arm.L.hand.x)) < 0.2;
      const fist = { L: gripOf(p.arm.L), R: gripOf(p.arm.R) };
      for (const [k] of SIDES) {
        const g = p.leg[k];
        const stretch = Math.max(Math.abs(F[`T${k}`].o.distanceTo(F[`S${k}`].o) - LEN.thigh), Math.abs(F[`S${k}`].o.distanceTo(g.ankle) - LEN.shin), Math.abs(F[`U${k}`].o.distanceTo(F[`A${k}`].o) - LEN.upper), Math.abs(F[`A${k}`].o.distanceTo(p.arm[k].hand) - (p.arm[k].flat || p.arm[k].knuckles ? LEN.wrist : LEN.fore)));
        if (stretch > 0.002) says('a limb changes length');
        if (holding && Math.hypot(fist[k].y - bar.y, fist[k].z - bar.z) > 0.005) says('a hand comes off the bar');
        // Only someone with both feet on the floor may let go of the dip bars.
        const down = p.at!.free && SIDES.every(([j]) => p.leg[j].ankle.y < 0.1);
        if (rails && !down && (Math.abs(Math.abs(p.arm[k].hand.x) - rails) > 0.005 || Math.abs(p.arm[k].hand.y - hook!.y) > 0.02)) says('a hand comes off its bar');
        if (rails && [F[`T${k}`].o, F[`S${k}`].o, g.ankle].some((o) => Math.abs(o.x) > rails - 0.09)) says('a leg goes through a bar');
        // The roller is 6 cm thick to its middle; the thigh rests against it when it is snug.
        if (roller) for (const [a, b] of [[F[`T${k}`].o, F[`S${k}`].o], [F[`S${k}`].o, g.ankle]]) for (let u = 0; u <= 1; u += 0.05) { const q = a.clone().lerp(b, u); if (Math.abs(q.x) < 0.3 && Math.hypot(q.y - roller.y - (p.at!.pad?.y ?? 0), q.z - roller.z) < 0.13) says('a leg goes through the thigh pad'); }
        if (g.ankle.y < 0.079) says('a foot sinks into the floor');
        const knee = F[`S${k}`].o;
        const off = Math.abs((knee.x - g.ankle.x) * g.toe.z - (knee.z - g.ankle.z) * g.toe.x);
        if (!wrong && !p.at!.rack && !p.at!.sat && s.badge === undefined && off > 0.08) says('a knee strays from the line of its toes');
      }
      if (wrong) shown = Math.max(shown, MISTAKES[s.title]?.much(F, p) ?? 0);
      for (const { k, middle, end } of pair) {
        const way = end.clone().sub(middle).normalize();
        const size = bells! / BELL_FLOOR;
        const low = middle.y - size * (Math.abs(way.y) * 0.132 + Math.sqrt(1 - way.y ** 2) * 0.0572);
        if (low < -0.002) says('a dumbbell goes through the floor');
        if (!p.at!.free) {
          if (fist[k].distanceTo(middle) > 0.003) says('a hand comes off its dumbbell');
          const fore = p.arm[k].knuckles ?? p.arm[k].hand.clone().sub(F[`A${k}`].o).normalize();
          if (Math.abs(90 - deg(way.angleTo(fore))) > 35) says('a dumbbell lies across the fist at a slant');
        } else if (Math.abs(middle.y - bells!) > 0.001) says('the hands are off a dumbbell before the floor holds it');
      }
      if (step) {
        const up = SIDES.filter(([k]) => { const a = p.leg[k].ankle; return a.y < 0.081 || (Math.abs(a.y - step.top - 0.08) < 0.001 && a.z > step.back && a.z + 0.05 < step.front && Math.abs(a.x) < step.half); });
        if (p.at!.free && !up.length) says('the hands are off the bar with no foot on anything');
        for (const [k] of SIDES) {
          const g = p.leg[k];
          const sole = g.ankle.clone().addScaledVector(g.sole ?? V(0, 1, 0), -0.08);
          for (const far of [-0.055, 0.05, 0.11, 0.17]) { const q = sole.clone().addScaledVector(g.toe, far); if (q.y < -0.002) says('a foot goes through the floor'); if (q.y < step.top - 0.002 && q.z > step.back && q.z < step.front) says('a foot goes through the step'); }
        }
      }
      if (before && !p.at!.sat && !(step && !p.at!.free) && SIDES.every(([k]) => plantedAt(p.leg[k]).distanceTo(plantedAt(before!.leg[k])) > 0.0005)) says('both feet move at once');
      if (handle) {
        const { grip, way } = p.at!;
        const hang = way.clone().sub(grip).normalize();
        // The ball, and the rim of the flat it stands on.
        const low = Math.min(grip.y + hang.y * 0.165 - 0.088, grip.y + hang.y * handle - 0.055 * Math.sqrt(1 - hang.y ** 2));
        if (low < -0.002) says('the kettlebell goes through the floor');
        if (p.at!.free ? Math.abs(grip.y - handle) > 0.001 || hang.y > -0.9999 : SIDES.some(([k]) => p.arm[k].hand.distanceTo(grip) > 0.04)) says('the hands are off the kettlebell before it stands on the floor');
        const ball = grip.clone().addScaledVector(hang, 0.165);
        for (const [k] of SIDES) for (const [a, b] of [[F[`T${k}`].o, F[`S${k}`].o], [F[`S${k}`].o, p.leg[k].ankle]]) if (new Line3(a, b).closestPointToPoint(ball, true, V(0, 0, 0)).distanceTo(ball) < 0.13) says('the kettlebell hits a leg');
      }
      if (pads) {
        const { yoke } = p.at!;
        const top = placed(F.C, 0, 0.322, 0);
        const over = yoke.y - pads.y;
        if (over < -0.001) says('the pads sink below where the weights rest');
        if (over > 0.001 && yoke.distanceTo(top) > 0.004) says('nothing holds the pads while the weights are up');
        // Coming in or going out, the shoulders must clear the pads from below.
        if (Math.abs(yoke.z - top.z) < 0.2 && top.y > yoke.y + 0.004) says('the shoulders go through the pads');
        if (p.at!.free ? over > 0.001 : SIDES.some(([k, s]) => p.arm[k].hand.distanceTo(yoke.clone().add(pads.grip.clone().setX(s * pads.grip.x))) > 0.006)) says('a hand comes off its handle');
        for (const [k] of SIDES) for (const far of p.leg[k].toes ? [0.05] : [0.05, 0.11, 0.17]) { const g = p.leg[k]; const q = g.ankle.clone().addScaledVector(g.sole ?? V(0, 1, 0), -0.08).addScaledVector(g.toe, far); if (q.y < -0.002) says('a foot goes through the floor'); if (Math.abs(q.x) < pads.block.half + 0.04 && q.z > pads.block.back + 0.008 && q.y < pads.block.top - 0.012) says('a foot goes through the block'); }
      }
      if (rope) {
        const up = p.at!.raised?.y ?? 0;
        const off = (p.at!.tug ?? V(0, 0, 0)).clone().add(V(0, up, 0));
        const home = (name: string) => Math.min(...[1, -1].map((s) => p.at![name].distanceTo(hangsAt(rope, s, p.at!.eye).add(p.at!.eye ? V(0, 0, 0) : off)))) < 0.001;
        if (p.at!.eye && p.at!.eye.distanceTo(rope.peg) > 0.001 && p.at!.eye.distanceTo(p.arm.R.hand) > 0.102) says('nobody holds the rope before it is clipped on');
        for (const [k, name] of [['L', 'left'], ['R', 'right']] as const) {
          if (!home(name) && p.arm[k].hand.distanceTo(p.at![name]) > 0.003) says('a hand is off the rope before the weights rest');
          if (!home(name) && up > 0.001) says('the pulley moves with the weight up');
          if (F[`S${k}`].o.y < 0.04) says('a knee goes through the floor');
          const g = p.leg[k];
          for (const far of g.toes ? [] : [-0.055, 0.05, 0.11, 0.17]) if (g.ankle.clone().addScaledVector(g.sole ?? V(0, 1, 0), -0.08).addScaledVector(g.toe, far).y < -0.002) says('a foot goes through the floor');
        }
        const ring = ringOf(rope, p.at!.left, p.at!.right, up);
        if (!p.at!.eye && rope.pulley.clone().add(V(0, up, 0)).distanceTo(ring) < rope.wound - 0.002) says('the rope goes slack');
      }
      if (thighs) {
        const open = p.at!.pads.x * 100;
        const out = p.at!.pads.y > 0;
        const over = (open - thighs.start) * thighs.side;
        if (!out && over < -0.01) says('the pads go past where the weights rest');
        for (const [k, s] of SIDES) {
          const [hip, knee, ankle] = [F[`T${k}`].o, F[`S${k}`].o, p.leg[k].ankle];
          if (!out && over > 0.05) {
            if (Math.abs(deg(Math.atan2(s * (knee.x - hip.x), knee.z - hip.z)) - open) > 0.5) says('the pads are out with no thigh on them');
            if (p.at!.free || p.arm[k].hand.distanceTo(hip.clone().setX(0).add(thighs.grip.clone().setX(s * thighs.grip.x))) > 0.003) says('a hand comes off its handle with the weights up');
          }
          // As seen from the pad's own arm, which turns about the hip.
          const own = (v: Vector3) => { const q = v.clone().sub(V(s * 0.09, thighs.hip.y, thighs.hip.z)); q.x *= s; return q.applyAxisAngle(V(0, 1, 0), -rad(open)); };
          const [a, b, c] = [own(hip), own(knee), own(ankle)];
          for (let u = 0; u <= 1; u += 0.05) for (const q of [a.clone().lerp(b, u), b.clone().lerp(c, u)]) {
            if (q.z > 0.23 && q.z < 0.43 && Math.abs(q.y) < 0.12 && q.x * thighs.side > 0.03 && q.x * thighs.side < 0.22) says('a leg goes through its pad');
            if (Math.abs(q.x - 0.118) < 0.05 && Math.abs(q.y + 0.2) < 0.05 && q.z > -0.05 && q.z < 0.44) says('a leg goes through the arm of the machine');
          }
        }
      }
      if (wide) {
        const { handle, eye } = p.at!;
        const up = p.at!.raised?.y ?? 0;
        const off = (p.at!.tug ?? V(0, 0, 0)).clone().add(V(0, up, 0));
        const home = handle.distanceTo(eye ? handleAt(wide, eye) : handleAt(wide).add(off)) < 0.001;
        if (eye && eye.distanceTo(wide.peg) > 0.001 && p.arm.R.hand.distanceTo(handle) > 0.003) says('nobody holds the handle before it is clipped on');
        const on = SIDES.filter(([k]) => p.arm[k].hand.distanceTo(handle) < 0.048);
        if (!home && !on.length) says('the hands are off the handle before the weights rest');
        if (!home && !p.at!.one && on.length < 2) says('a hand comes off the handle');
        if (!home && up > 0.001) says('the pulley moves with the weight up');
        if (!eye && wide.pulley.clone().add(V(0, up, 0)).distanceTo(handle) - RING < wide.wound - 0.002) says('the cable goes slack');
      }
      if (palms !== undefined) {
        const down = (q: Pose, k: 'L' | 'R') => !!q.arm[k].flat && Math.abs(q.arm[k].hand.y - palms - (q.at!.bench?.y ?? 0)) < 0.001;
        for (const [k] of SIDES) {
          if (p.arm[k].hand.y < palms + (p.at!.bench?.y ?? 0) - 0.001) says('a hand goes through the floor');
          if (before && down(p, k) && down(before, k) && p.arm[k].hand.distanceTo(before.arm[k].hand) > 0.0005) says('a hand slides along the floor');
          if (!down(p, k) && SIDES.some(([j]) => F[`S${j}`].o.y > 0.06)) says('a hand is off the floor with a knee up');
          if (F[`S${k}`].o.y < 0.04) says('a knee goes through the floor');
          if (plantedAt(p.leg[k]).y < 0.02) says('a foot goes through the floor');
        }
      }
      if (ground) {
        // A hand lying on something: its palm is 5.75 cm under the wrist.
        const on = (q: Pose, k: 'L' | 'R') => !!q.arm[k].flat && Math.abs(q.arm[k].hand.y - 0.0575 - (q.at!.bench?.y ?? 0)) < 0.0002;
        for (const [k] of SIDES) {
          if (p.arm[k].hand.y < 0.0565) says('a hand goes through the floor');
          if (before && on(p, k) && on(before, k) && p.arm[k].hand.distanceTo(before.arm[k].hand) > 0.0005) says('a hand slides along the floor');
          if (F[`S${k}`].o.y < 0.04) says('a knee goes through the floor');
          const g = p.leg[k];
          for (const far of g.toes ? [] : [-0.055, 0.05, 0.11, 0.17]) if (g.ankle.clone().addScaledVector(g.sole ?? V(0, 1, 0), -0.08).addScaledVector(g.toe, far).y < -0.012) says('a foot goes through the floor');
          // The feet come out only with both hands on the floor.
          if (ground.anchor && !(p.at!.free && on(p, 'L') && on(p, 'R')) && [before, n ? l.steps[0].pose(0) : null].some((q) => q && g.ankle.distanceTo(q.leg[k].ankle) > 0.001)) says('an ankle slides under the bar that holds it');
        }
      }
      if (post) {
        const low = SIDES.every(([k]) => p.leg[k].ankle.y < 0.081 || F[`S${k}`].o.y < 0.16);
        if (p.at!.free ? !low : p.arm.L.hand.distanceTo(post) > 0.065 || (before && !before.at!.free && p.arm.L.hand.distanceTo(before.arm.L.hand) > 0.0005)) says('a hand comes off the support');
      }
      if (behind) {
        const out = p.at!.handle.distanceTo(behind.pulley);
        if (out < behind.wound - 0.002) says('the cable goes slack');
        for (const [k] of SIDES) if (!(behind.right && k === 'L') && Math.abs(p.arm[k].hand.distanceTo(p.at!.handle) - behind.apart) > 0.003) says('a hand comes off the cable');
      }
      if (lap) {
        const turn = Math.asin((p.at!.pad.y - lap.pivot.y) / lap.reach);
        const over = turn - lap.down;
        const raised = p.at!.up?.y ?? 0;
        const middle = p.at!.pad.clone().add(V(0, raised, 0));
        if (over < -0.0005) says('the pad sinks below where the weights rest');
        if (over > 0.002 && raised > 0.001) says('the pad is unlocked with the weights up');
        for (const [k, s] of SIDES) {
          const [hip, knee, ankle] = [F[`T${k}`].o, F[`S${k}`].o, p.leg[k].ankle];
          // The pad is 7 cm thick and 13 deep, and a thigh is about 7 cm from its middle to its skin.
          const gap = new Line3(hip, knee).closestPointToPoint(middle.clone().setX(knee.x), true, V(0, 0, 0)).setX(0).distanceTo(middle);
          if (over > 0.002 && gap > 0.115) says('the pad is up with no thigh under it');
          for (let u = 0; u <= 1; u += 0.05) for (const q of [hip.clone().lerp(knee, u), knee.clone().lerp(ankle, u)]) if (Math.abs(q.x) < 0.26 && Math.abs(q.z - middle.z) < 0.09 && Math.abs(q.y - middle.y) < 0.074) says('a leg goes through the thigh pad');
          const handle = lap.pivot.clone().add(V(s * lap.grip.x, Math.sin(turn) * lap.grip.z + lap.grip.y, -Math.cos(turn) * lap.grip.z));
          if (!p.at!.free && p.arm[k].hand.distanceTo(handle) > 0.003) says('a hand comes off its handle');
          if (p.at!.free && over > 0.002) says('the hands are free with the weights up');
          const g = p.leg[k];
          for (const far of g.toes ? [0.05] : [-0.055, 0.05, 0.11, 0.17]) { const q = g.ankle.clone().addScaledVector(g.sole ?? V(0, 1, 0), -0.08).addScaledVector(g.toe, far); if (q.y < -0.002) says('a foot goes through the floor'); if (Math.abs(q.x) < lap.step.half + 0.04 && q.z > lap.step.back + 0.008 && q.z < lap.step.front && q.y < lap.step.top - 0.012) says('a foot goes through the step'); }
        }
      }
      if (hang) for (const [k, s, name] of [['L', 1, 'left'], ['R', -1, 'right']] as const) {
        const home = p.at![name].distanceTo(hang.clone().setX(s * hang.x).add(name === 'right' && p.at!.raised ? p.at!.raised : V(0, 0, 0))) < 0.001;
        if (!home && p.arm[k].hand.distanceTo(p.at![name]) > 0.003) says('a hand is off its handle before the weights rest');
        if (name === 'right' && !home && (p.at!.raised?.y ?? 0) > 0.001) says('a pulley moves with its weight up');
      }
      if (legs) {
        const swing = p.at!.turn.x * 100;
        const roller = rollerAt(legs, swing);
        const up = (swing - legs.rest) * (legs.front > 0 ? 1 : -1);
        if (up < -0.01) says('the roller goes past where the weights rest');
        for (const [k, s] of SIDES) {
          const [knee, ankle] = [F[`S${k}`].o, p.leg[k].ankle];
          // How near the middle of the roller comes to the middle of the shin, which it is `front` of when it touches.
          const gap = new Line3(knee, ankle).closestPointToPoint(roller.clone().setX(knee.x), true, V(0, 0, 0)).setX(0).distanceTo(roller);
          // Past the ends of the roller there is nothing to hit: it reaches 22 cm to the right and 20 to the left.
          let near = Infinity;
          for (let x = -0.22; x <= 0.2; x += 0.03) near = Math.min(near, new Line3(knee, ankle).closestPointToPoint(roller.clone().setX(x), true, V(0, 0, 0)).distanceTo(roller.clone().setX(x)));
          if (near < Math.abs(legs.front) - 0.004) says('a shin goes through the roller');
          if (up > 0.01 && gap > Math.abs(legs.front) + 0.006) says('the roller is up with no shin on it');
          if (up > 0.01 && p.arm[k].hand.distanceTo(legs.hip.clone().add(legs.grip).setX(s * legs.grip.x)) > 0.003) says('a hand comes off its handle while the weights are up');
        }
        if (up > 0.01 && p.at!.pad?.z) says('the back pad moves with the weights up');
        if (up > 0.01 && p.at!.gate?.x) says('the thigh pad is open with the weights up');
      }
      if (sled) {
        const way = sled.held.clone().sub(sled.stop).normalize();
        const over = (from: Vector3) => p.at!.plate.clone().sub(from).dot(way); // how far up the rails it is from there
        const lock = p.at!.catch.x;
        const held = Math.abs(over(sled.held)) < 0.001 && lock > 0.99;
        // The sole lies on the plate, 8 cm under the ankle.
        const on = SIDES.every(([k]) => { const a = p.leg[k].ankle.clone().sub(p.at!.plate); return Math.abs(a.dot(p.leg[k].sole ?? V(0, 1, 0)) - 0.08) < 0.002 && a.length() < 0.25; });
        if (!on && !held && Math.abs(over(sled.stop)) > 0.001) says('the feet are off the sled before something holds it');
        if (over(sled.stop) < -0.001) says('the sled goes through the safety stops');
        if (lock > 0.01 && over(sled.held) < -0.001) says('the sled goes through the catches');
        if (before && Math.abs(before.at!.catch.x - lock) > 0.001 && over(sled.held) < 0.01) says('the catches move with the sled on them');
      }
      if (bar) {
      const at = (h?: number) => h !== undefined && Math.abs(bar.y - h) < 0.001;
      const held = (hook && bar.distanceTo(hook) < 0.0015) || at(safety === undefined ? undefined : safety + 0.0145) || at(floor);
      if (p.at!.free && !held) says('the hands are off the bar before something holds it');
      if (stand && bar.z > hook!.z + 0.001) says('the handle goes past its stand');
      if (floor !== undefined && bar.y < floor - 0.001) says('the plates go through the floor');
      if (p.at!.rack && hook) {
        if (safety !== undefined && Math.abs(bar.z - hook.z) > 0.1 && bar.y - 0.0145 < safety - 0.0005) says('the bar goes below the safety bars');
        const past = (bar.z - hook.z) * uprights;
        if (past > 0.001) says('the bar goes through the uprights');
        if (past > -0.03 && bar.y < hook.y - 0.001) says('the bar drops below the hooks');
        // The lip in front of the hook stands 3 cm above the bar's middle.
        if (past < -0.012 && past > -0.05 && bar.y < hook.y + 0.036) says('the bar goes through the lip of the hooks');
      }
      }
      track.push([...Object.values(F).map((f) => f.o.clone()), ...(bar ? [bar.clone()] : []), ...pair.flatMap((x) => [x.middle.clone(), x.end.clone()]), ...(wide ? [p.at!.handle.clone()] : []), ...(handle ? [p.at!.grip.clone(), p.at!.grip.clone().lerp(p.at!.way, 0.165)] : [])]);
      before = p;
      if (i % 6) continue;
      rig.place(p, EYE); // the whole body only here: a pointer may sit on a muscle
      const deep = !bar || rails || CLOSES_IN.includes(s.title) ? 0 : barDepth(rig, bar, half);
      if (deep > worst) worst = deep;
      if (bar && p.at!.free && !rails && barTouches(rig, bar, half)) says(`the body touches the bar after the hands let go, at ${t.toFixed(1)} s`);
      if (rope && !p.at!.free) {
        // The wire, and each strand from a little past the fist, must pass clear of the head and the trunk.
        const ring = ringOf(rope, p.at!.left, p.at!.right);
        const ray = new Raycaster();
        const parts = [rig.skull, ...rig.tubes.filter((x) => !/arm|wrist|biceps|triceps|shoulder/.test(x.part)).map((x) => x.mesh)];
        for (const mesh of parts) { mesh.geometry.computeBoundingSphere(); mesh.updateMatrixWorld(true); }
        for (const [from, to] of [[rope.pulley, ring], [ring, p.at!.left], [ring, p.at!.right]]) { const way = to.clone().sub(from); ray.far = way.length() - 0.05; ray.set(from, way.normalize()); if (ray.intersectObjects(parts, false).length) says(`the rope goes through the body at ${t.toFixed(1)} s`); }
      }
      if (pair.some((x) => bellInside(rig, x.middle, x.end) > 0)) says(`a dumbbell goes into the body at ${t.toFixed(1)} s`);
      // Every pointer must be inside the picture, on every size of phone.
      const spots = (s.marks?.(rig, t) ?? []).flatMap((m) => ('dot' in m || 'arrow' in m ? pointsOf(m) : []));
      if (spots.length) for (const [w, h] of BOXES) {
        cam.aspect = w / h;
        aim(cam, viewAt(s, t), zoomFor(cam.aspect));
        cam.updateMatrixWorld();
        for (const v of spots) { const q = v.clone().project(cam); if (Math.max(Math.abs(q.x), Math.abs(q.y)) > 0.98) says(`a pointer leaves the picture at ${w} x ${h}`); }
      }
    }
    if (worst > 0) says(`the bar goes ${worst} mm into the body`);
    if (s.badge && [...Array(Math.ceil(s.seconds * 10))].some((_, i) => s.badge!(i / 10) === 'Mistake') && shown < (MISTAKES[s.title]?.least ?? Infinity)) says('the mistake does not show');
    for (let i = 1; i < track.length; i++) track[i].forEach((q, j) => {
      if (q.distanceTo(track[i - 1][j]) * HZ > 3) says('something moves faster than 3 m/s');
      if (i > 1 && q.clone().addScaledVector(track[i - 1][j], -2).add(track[i - 2][j]).length() * HZ * HZ > 30) says('something jumps');
    });
  }
  rig.dispose();
  return [...bad];
}

/** Why this lesson may not be shown as widely as it asks to be. Empty means it may. */
export function lessonBlock(o: { lesson: Lesson; release: Release; lift: Release; record: unknown; motion: Motion | null; problems?: string[] }): string[] {
  const bad = [...(o.problems ?? lessonProblems(o.lesson))];
  const wide = { draft: 0, admin: 1, everyone: 2 };
  if (wide[o.release] > wide[o.lift]) bad.push('it is open to more people than its lift is');
  if (o.release === 'draft' && !o.record) return bad;
  const parsed = LessonShape.safeParse(o.record);
  if (!parsed.success) return [...bad, o.record ? `its record is incomplete: ${z.prettifyError(parsed.error)}` : 'it has no record'];
  if (parsed.data.name !== o.lesson.name) bad.push('its record is for another lift');
  if (o.release === 'draft') return bad;
  const v = parsed.data.review;
  if (v.verdict !== 'pass') bad.push(`its review is held: ${v.reason}`);
  for (const p of v.points) if (p.outcome === 'open' && (p.severity === 'Critical' || p.severity === 'Major')) bad.push(`point ${p.id} (${p.severity}) is still open`);
  if (!v.blindStandard || !v.video || !v.planted.found) bad.push('its review missed a part: the blind standard, the video or the planted fault');
  if (/claude|opus|sonnet|haiku|fable/i.test(v.model)) bad.push('the builder cannot pass its own lesson');
  if (v.words !== lessonWords(o.lesson)) bad.push('its words, timing, views or labels changed after its review');
  const m = o.motion ? moved(o.motion, lessonMotion(o.lesson)) : null;
  if (!m) bad.push('the lesson that was reviewed is not on file');
  else if (m.mm > MAY_MOVE) bad.push(`its drawing moved after its review: ${m.what} by ${m.mm} mm`);
  if (o.release === 'everyone' && !parsed.data.nate.openToEveryone) bad.push("Nate's yes to open it is not on record");
  return bad;
}
