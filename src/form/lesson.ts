// A guided lesson (docs/FORM_DEMOS.md Section 7): one lift taught a step at a
// time on the same live figure, with pointers. Pure recipe and math, so the
// checks in tests/form can run a lesson with no screen. Changing any of it
// after its review sends it back to review.
import { PerspectiveCamera, type Vector3 } from 'three';
import { SIDES, rad, type Pose } from './figure';
import type { LegMachine } from './leg-machine';
import type { Lift, View } from './lift';
import type { Rig } from './rig';
import type { HandleStation } from './handle-station';
import type { RopeStation } from './rope-station';
import type { ThighStation } from './thigh-station';

/** Something drawn over the figure. Every point is a place on the body or the equipment, so nothing floats. */
export type Mark =
  /** A spot, and its name if it has one: written to one side, `dy` pixels lower. */
  | { dot: Vector3; label?: string; side?: 1 | -1; dy?: number }
  | { line: Vector3[]; dash?: boolean; label?: string; /** An arrowhead at its end. */ end?: boolean; /** How far above the line its label sits. */ up?: number }
  | { ring: Vector3; r: number; bad?: boolean }
  | { arrow: [Vector3, Vector3] };

export interface Step {
  title: string;
  text: string;
  /** How long it plays before the lesson moves on. */
  seconds: number;
  /** The moment that shows the point best: what someone with Reduce Motion sees. */
  still: number;
  view: View;
  /** A second view, the second it starts to move there and, if it comes back, the second it starts to. */
  then?: { view: View; from: number; until?: number };
  pose(t: number): Pose;
  /** The spoken part of the rep, for a step that plays whole reps. */
  caption?(t: number): string;
  badge?(t: number): 'Mistake' | 'Correct' | 'Stuck' | null;
  marks?(rig: Rig, t: number): Mark[];
}

export interface Lesson {
  /** Its lift's name in the starter library, exactly. */
  name: string;
  /** The lift's muscles, with the lesson's own equipment. */
  lift: Lift;
  /** Where the bar can rest, so where the hands may leave it. The checks read this; the drawing does not. */
  rests: {
    /** The bar's middle when it lies in the hooks, and which side of it the uprights are on: 1 in front of the lifter, -1 behind their head. */
    hook?: Vector3; uprights?: 1 | -1;
    /** The top of the safety bars. */
    safety?: number;
    /** The bar's height with its plates on the floor. */
    floor?: number;
    /** For a pair of dumbbells: the height of their middles when they lie on the floor. */
    bells?: number;
    /** For a kettlebell: the height of the middle of its handle when it stands on the floor. */
    handle?: number;
    /** For hanging from a fixed bar (its middle is `hook`): the step the feet leave and come back to, from its back edge to its front one. */
    step?: { top: number; back: number; front: number; half: number };
    /** For two bars, one along each side of the body, running front to back: how far out each is. `hook` is then the point midway between the hands. */
    rails?: number;
    /** For a thigh pad on a machine: the middle of its roller when it is snug. A pose that moves it says by how much (`pad`). */
    roller?: { y: number; z: number };
    /** For a cable handle that lies on a stand (at `hook`) when the weights are down: it can't go further toward the pulley than that. */
    stand?: boolean;
    /** For a short handle: how far to each side it reaches. */
    half?: number;
    /** For shoulder pads on a machine: how high they are with the weights down, where the left grip is from them, and the block the feet stand on. */
    pads?: { y: number; grip: Vector3; block: { top: number; back: number; half: number } };
    /** For two cable handles: where the left one hangs from its pulley with the weights down; the right one mirrors it. A pose says how far above its place the right pulley is (`raised`). */
    hang?: Vector3;
    /** For a leg machine: where the lifter sits, where its roller is from the knee, and the shin's angle with the weights down. A pose says how far the roller has swung (`turn`, in hundreds of degrees). */
    legs?: LegMachine;
    /** For the two machines that swing the thighs: which side of them the pads are on, and how wide the pads are with the weights down. A pose says how wide they are now (`pads`, in hundreds of degrees) and whether the lever is out (y). */
    thighs?: ThighStation;
    /** For a pad across the thighs on an arm that turns: where it turns, how long it is, how far it is turned with the weights down (radians), where the left handle is from there, and the step under the feet. A pose says how far up its post the pad is (`up`). */
    lap?: { pivot: Vector3; reach: number; down: number; grip: Vector3; step: { top: number; back: number; front: number; half: number } };
    /** For a rope on a cable: its pulley, how far below that its ring hangs with the weights down, and how long the rope is from there to each fist. A pose says how far above its place the pulley is (`raised`). */
    rope?: RopeStation;
    /** For one wide handle on a cable, held in both hands: its pulley, and how far below that the handle's ring hangs with the weights down. */
    wide?: HandleStation;
    /** For a lift on the floor with nothing held: how high the wrist of a hand lying flat is. A pose may put the hands on something raised (`bench`, its top). */
    palms?: number;
    /** For a lift on the back or the knees with nothing held: a free hand may stand on the floor, or on something raised (`bench`, its top), and one that does cannot slide. `anchor`: a fixed bar holds the shins, so the ankles move only with both hands on the floor. */
    ground?: { anchor?: true };
    /** For a fixed upright handle: where the left hand holds it, and the right one too if it says so. They let go only with both feet flat on the floor, or on the knees. */
    post?: Vector3;
    /** For a cable that pulls from behind and stays in the hands the whole lesson: its pulley, how far that is from `handle` with the weights down, how far each hand is from `handle`, and whether only the right one holds it. */
    behind?: { pulley: Vector3; wound: number; apart: number; right?: true };
    /** For a sled on rails: where its foot plate is when the catches hold it, and when the safety stops do. A pose says how far the catches are swung in (`catch`, 0 to 1). */
    sled?: { held: Vector3; stop: Vector3 };
  };
  steps: Step[];
}

export const smooth = (u: number) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); };
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export const between = (a: View, b: View, u: number): View => ({ az: mix(a.az, b.az, u), el: mix(a.el, b.el, u), dist: mix(a.dist, b.dist, u), at: b.at.map((y, i) => mix(a.at[i], y, u)) as View['at'] });

/** Where a step is seen from at this moment. */
export const viewAt = (s: Step, t: number): View => (s.then ? between(s.view, s.then.view, smooth(t - s.then.from) * (1 - smooth(t - (s.then.until ?? Infinity)))) : { ...s.view });
/** The same view, turned to the nearest way round from another. */
export function nearest(from: View, to: View): View { return { ...from, az: to.az + ((((from.az - to.az) % 360) + 540) % 360) - 180 }; }

/** Stands the camera where the view says. `zoom` above 1 steps back, for a narrow or a very wide box. */
export function aim(cam: PerspectiveCamera, v: View, zoom: number): Vector3 {
  const D = v.dist * zoom;
  const c = v.at;
  cam.position.set(c[0] + D * Math.sin(rad(v.az)) * Math.cos(rad(v.el)), c[1] + D * Math.sin(rad(v.el)), c[2] + D * Math.cos(rad(v.az)) * Math.cos(rad(v.el)));
  cam.lookAt(...c);
  cam.updateProjectionMatrix();
  return cam.position;
}
/** How far back to stand for a box this shape. */
export const zoomFor = (aspect: number) => Math.max(1, 0.92 / aspect);

/** Everything about one arm and leg, moved together. */
export function shifted(p: Pose, by: Vector3): Pose {
  p.hip.add(by);
  for (const v of Object.values(p.at ?? {})) v.add(by);
  for (const [k] of SIDES) { p.arm[k].hand.add(by); p.arm[k].elbow?.add(by); p.leg[k].ankle.add(by); p.leg[k].knee?.add(by); }
  return p;
}
/** Whether the lifter, a foot, or the bar or a dumbbell, has to jump to get from one step to the next. */
export const startsElsewhere = (was: Pose, will: Pose) => was.hip.distanceTo(will.hip) > 0.05 || SIDES.some(([k]) => was.leg[k].ankle.distanceTo(will.leg[k].ankle) > 0.05) || ['bar', 'left', 'right'].some((k) => was.at?.[k] && will.at?.[k] && was.at[k].distanceTo(will.at[k]) > 0.05);
