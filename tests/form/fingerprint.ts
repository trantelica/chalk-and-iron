// What exactly was reviewed. A lift's words must match its review letter for
// letter; its drawing may not have moved by more than MAY_MOVE anywhere.
import { createHash } from 'node:crypto';
import { Box3, Vector3, type Mesh } from 'three';
import type { Lift } from '@/form/lift';
import { placeAt, rigFor } from './measure';

/** Millimeters. Less than this cannot be seen; more goes back to review. */
export const MAY_MOVE = 5;

/** Everything a person reads, and what the timing and the colors say. */
export function wordsOf(l: Lift): string {
  const said = [l.name, l.title, l.main, l.help, l.steady ?? [], l.oneSide ?? '', l.views, l.phases.map((p) => [p.caption, p.cue, p.seconds, p.from, p.to, p.step]), l.ease, l.steps, l.lookFor, l.mistake, ...(l.oneLeg ? [l.oneLeg] : []), ...(l.sideHip ? ['sideHip'] : []), ...(l.round ? ['round'] : []), ...(l.note ? [l.note] : []), ...(l.mapNote ? [l.mapNote] : [])];
  return createHash('sha256').update(JSON.stringify(said)).digest('hex');
}

/** Where every joint, hand, muscle and piece of equipment is, in whole millimeters. */
export type Motion = Record<string, number[]>;
export function motionOf(l: Lift): Motion {
  const rig = rigFor(l);
  const out: Motion = {};
  const note = (name: string, ...vs: Vector3[]) => { const a = (out[name] ??= []); for (const v of vs) a.push(...v.toArray().map((x) => Math.round(x * 1000))); };
  for (let i = 0; i <= 8; i++) {
    placeAt(rig, l, i / 8);
    for (const [name, f] of Object.entries(rig.F)) note(name, f.o);
    for (const k of ['L', 'R'] as const) {
      const h = rig.hands[k].root;
      // Three points on the hand, so a turned hand counts as moved.
      note(`hand ${k}`, h.position, ...[new Vector3(0, 0.1, 0), new Vector3(0, 0, 0.1)].map((v) => v.applyQuaternion(h.quaternion).add(h.position)));
      note(`foot ${k}`, rig.F[`F${k}`].o.clone().addScaledVector(rig.F[`F${k}`].z, 0.18), rig.F[`F${k}`].o.clone().addScaledVector(rig.F[`F${k}`].y, 0.1));
    }
    for (const [name, o] of Object.entries(rig.gear!.parts)) { const b = new Box3().setFromObject(o); note(`gear ${name}`, b.min, b.max); }
    if (i % 4 === 0) {
      rig.tubes.forEach((t, j) => { const r = t.rings[7]; note(`skin ${j}`, r.c, new Vector3(r.w, r.d, 0)); });
      let j = 0;
      rig.gear!.root.traverse((o) => { if ((o as Mesh).isMesh) { const b = new Box3().setFromObject(o); note(`piece ${j++}`, b.min, b.max); } });
    }
  }
  rig.dispose();
  return out;
}

/** How far the drawing has moved from the one that was reviewed, in millimeters. */
export function moved(was: Motion, now: Motion): { mm: number; what: string } {
  let worst = { mm: 0, what: '' };
  for (const name of new Set([...Object.keys(was), ...Object.keys(now)])) {
    const [a, b] = [was[name], now[name]];
    if (!a || !b || a.length !== b.length) return { mm: Infinity, what: name };
    for (let i = 0; i < a.length; i += 3) {
      const mm = Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]);
      if (mm > worst.mm) worst = { mm: Math.round(mm * 10) / 10, what: name };
    }
  }
  return worst;
}
