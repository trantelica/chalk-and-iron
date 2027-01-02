// What one lift is made of. Each lift is a small recipe in src/form/lifts/:
// where the joints are at each moment of the rep, its equipment, and its words.
// Changing any of it after its review sends the lift back to review
// (docs/FORM_DEMOS.md Section 3; tests/form/records.test.ts enforces it).
import type { Muscle } from './body';
import type { Pose, Side } from './figure';
import type { Gear, Materials } from './gear';

export interface View { az: number; el: number; dist: number; at: [number, number, number] }

/** A stretch of the rep: from one depth to another, 0 being the start of the lift and 1 its far end. */
export interface Phase {
  caption: string;
  /** The smaller line: usually the breathing. */
  cue: string;
  seconds: number;
  from: number;
  to: number;
  /** Which of the three steps it belongs to. */
  step: number;
}

export interface Lift {
  /** Its name in the starter library, exactly. */
  name: string;
  /** The short name for headings and tabs. */
  title: string;
  /** A line under the name that a person must see before they press play, such as a slowed-down demo. */
  note?: string;
  main: Muscle[];
  help: Muscle[];
  /** Helping muscles that hold the body still rather than move it. */
  steady?: Muscle[];
  /** A line under the muscle map, when its names leave something out. */
  mapNote?: string;
  /** The glutes do the main work at the outside of the hip, and only help behind it. */
  sideHip?: true;
  /** For a lift done one arm or leg at a time: the side doing the work. */
  oneSide?: Side;
  /** For a lift done one leg at a time with both arms holding on: the leg doing the work. */
  oneLeg?: Side;
  view: View;
  /** Where it can be seen from: a turn, and for a close-up what else changes from `view`. */
  views: [label: string, az: number, close?: Partial<View>][];
  phases: Phase[];
  /** True when the drawing must slow the pose at both ends of a phase; false when the pose already does. */
  ease: boolean;
  /** The rep goes round instead of there and back: its far end is its start again, as when each side takes a turn. */
  round?: true;
  steps: [title: string, text: string][];
  lookFor: string;
  mistake: string;
  pose(d: number): Pose;
  gear(m: Materials): Gear;
}

/** One of a lift's views, whole. */
export const viewOf = (l: Pick<Lift, 'view'>, [, az, close]: Lift['views'][number]): View => ({ ...l.view, ...close, az });

export const repSeconds = (l: Pick<Lift, 'phases'>) => l.phases.reduce((a, p) => a + p.seconds, 0);

/** Where the rep is after this many seconds: which phase, and how deep. */
export function momentAt(l: Pick<Lift, 'phases' | 'ease'>, seconds: number): { phase: number; depth: number } {
  let t = seconds % repSeconds(l);
  let i = 0;
  while (i < l.phases.length - 1 && t >= l.phases[i].seconds) t -= l.phases[i++].seconds;
  const p = l.phases[i];
  const u = Math.min(1, t / p.seconds);
  return { phase: i, depth: p.from + (p.to - p.from) * (l.ease ? (1 - Math.cos(Math.PI * u)) / 2 : u) };
}
