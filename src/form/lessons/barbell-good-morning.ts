import { RACK_X, backRack, racked } from '../back-rack';
import { SIDES, V, at, pitched, type Frames, type Pose } from '../figure';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, backLine, bodyOf, outer, roundedBack, type Body, type Keys } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { bowing, hinging, lift as bow } from '../lifts/barbell-good-morning';

// ---- the rack: hooks a little below the standing bar, safety bars just below its lowest point
const LOWEST = hinging(1).at!.bar.y;
const SAFETY = LOWEST - 0.0145 - 0.04;
/** Standing under the bar while it is on the hooks (0), up to standing tall with it (1). */
const dip = (lifted: number) => bowing(18 - 8 * lifted, 28 - 26 * lifted);
const { hook: HOOKED, beside, moving, standing, getUnder, takeOut, putBack, gear } = backRack(() => hinging(0), dip, SAFETY);

/** Bowed down and stuck: the knees bend, this far, until the safety bars hold the bar. */
const sinking = (u: number) => bowing(-10 + 25 * u, 31 + 28 * u);
const SAVED = (() => { let [a, b] = [0, 1]; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (sinking(m).at!.bar.y - 0.0145 > SAFETY) a = m; else b = m; } return a; })();
const CAUGHT = sinking(SAVED).at!.bar;
const ON = bodyOf(sinking(SAVED));
const OUT = 0.55;
const SUNK: Body = { ...ON, hip: [ON.hip[0] - 0.05, ON.hip[1]] };
const LET_GO: Body = { ...SUNK, hip: [ON.hip[0] - 0.1, ON.hip[1] + 0.07], lean: ON.lean + 6, hand: V(0.3, 0.66, 0.5), elbow: V(0.4, -0.6, -0.6), front: V(0, 0.2, 1), back: V(0.1, 0.9, 0.3), girdle: V(0, 0, 0.02) };
const OUT_LEFT: Body = { ...LET_GO, hip: [0.62, ON.hip[1] + 0.33], lean: 66, hand: V(0.3, 0.52, 0.74), feet: [OUT, 0] };
const OUT_BOTH: Body = { ...OUT_LEFT, hip: [0.62, OUT - 0.22], lean: 54, hand: V(0.3, 0.55, 0.86), feet: [OUT, OUT] };
const ESCAPE: Keys = [[2.9, ON], [3.4, SUNK], [4, LET_GO], [5, OUT_LEFT], [5.9, OUT_BOTH], [7, standing(OUT)]];
function failing(t: number): Pose {
  if (t > 2.9) return moving(ESCAPE, t, CAUGHT, t < 3.4);
  const [d, u] = along([[0, 1, 0], [0.1, 1, 0], [0.8, 0.86, 0], [1.3, 0.86, 0], [2, 1, 0], [2.8, 1, SAVED]], t);
  return racked(u ? sinking(u) : hinging(d));
}

/** The back rounds by this much, and the bar stays where it lies on it. */
export function rounded(p: Pose, bend: number): Pose {
  const chest = (q: Pose) => pitched(at(pitched(q.hip, q.pelvis), 0, 0.22, -0.01), q.chest);
  const C = chest(p);
  const from = p.at!.bar.clone().sub(C.o);
  const [up, out] = [from.dot(C.y), from.dot(C.z)];
  roundedBack(p, bend);
  const by = at(chest(p), 0, up, out).sub(p.at!.bar);
  p.at!.bar.add(by);
  for (const [k] of SIDES) p.arm[k].hand.add(by);
  return p;
}
/** The shoulder blades, loose and then drawn together under the bar. */
function shelf(t: number): Pose {
  const p = hinging(0);
  const u = smooth((t - 1) / 0.9);
  for (const [k] of SIDES) p.arm[k].girdle = [0.014 - 0.022 * u, 0.006 * u, 0.026 - 0.04 * u];
  return p;
}

// ---- what each step plays
const down = (t: number) => along([[0.4, 0], [3.2, 1]], t)[0];
const rise = (t: number) => along([[0.4, 1], [2.4, 0]], t)[0];
const rounding = (t: number) => { const [d, bend] = along([[0.3, 0, 0], [2.1, 0.95, 32], [3, 0.95, 32], [4.3, 0, 0], [4.6, 0, 0], [6.7, 0.9, 0], [7.3, 0.9, 0]], t); return rounded(hinging(d), bend); };

const once = repSeconds(bow);
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...bow.view };
const SIDE: View = { az: 90, el: 3, dist: 3.8, at: [0, 0.84, 0.05] };
const RACKED: View = { az: 101, el: 4, dist: 4.1, at: [0, 0.84, 0.08] };
const MID = 0.055;
const plumb: Mark = { line: [V(0, 1.55, MID), V(0, 0.004, MID)], dash: true };
const knees = (F: Frames): Mark[] => [{ line: [F.TL.o, F.SL.o, F.FL.o].map((v) => outer(v, 0.24)) }];

export const lesson: Lesson = {
  name: bow.name,
  lift: { ...bow, gear },
  rests: { hook: HOOKED, uprights: 1, safety: SAFETY },
  steps: [
    {
      title: 'Set the rack', text: 'Set the hooks just below your shoulders. Set the safety bars just below the lowest point the bar will reach.',
      seconds: 7.4, still: 3, view: { ...RACKED, az: 118 }, pose: beside,
      marks: () => [
        { dot: V(RACK_X, HOOKED.y, HOOKED.z), label: 'Hooks', side: -1, dy: -46 }, { dot: V(RACK_X, SAFETY, HOOKED.z - 0.6), label: 'Safety bars', side: 1, dy: 66 },
        { line: [V(RACK_X, LOWEST, 0.33), V(RACK_X, LOWEST, -0.46)], dash: true, label: 'Bar’s lowest point' },
      ],
    },
    { title: 'Get under the bar', text: 'Use an empty bar. Grip it evenly, outside your shoulders, and duck under with both feet below it.', seconds: 5.8, still: 2.7, view: RACKED, pose: getUnder },
    {
      title: 'Make a shelf', text: 'Squeeze your shoulder blades together. Rest the bar on the muscle across your upper back, never on your neck.',
      seconds: 6.2, still: 2.6, view: { az: 154, el: 27, dist: 1.75, at: [0, 1.36, 0] }, pose: shelf,
      marks(rig, t) {
        const [a, b] = [0.085, -0.085].map((x) => hinging(0).at!.bar.clone().add(V(x, 0.012, -0.015)));
        return [{ line: [a, b] }, { dot: a, label: 'Muscle, not bone', side: 1, dy: -64 }, { dot: b }, ...(t > 0.9 ? [1, -1].map((x): Mark => ({ arrow: [at(rig.F.C, x * 0.17, 0.13, -0.13), at(rig.F.C, x * 0.085, 0.13, -0.13)] })) : [])];
      },
    },
    {
      title: 'Take it out', text: 'Stand up to clear both hooks, then take two small steps back. Feet about shoulder width, knees a little bent.', seconds: 6.6, still: 2.5, view: { ...RACKED, az: 112, el: 7 }, pose: takeOut,
      marks: (_rig, t) => (t > 2 && t < 3.1 ? SIDES.map(([, s]): Mark => ({ dot: V(s * RACK_X, hinging(0).at!.bar.y, HOOKED.z), ...(s > 0 ? { label: 'Clear of both hooks', side: 1 as const, dy: -58 } : {}) })) : []),
    },
    {
      title: 'Hips back', text: 'Breathe in and tighten your middle. Push your hips straight back and let your chest come down, back flat.',
      seconds: 7.2, still: 4.2, view: SIDE, pose: (t) => hinging(down(t)), caption: (t) => (t > 3.5 ? PAUSED : ''),
      marks: (rig, t) => { const o = rig.F.P.o.clone().add(V(0.2, 0, -0.16)); return [plumb, backLine(rig.F), ...(t > 0.5 && t < 3 ? [{ arrow: [o, o.clone().add(V(0, 0, -0.17))] } as Mark] : [])]; },
    },
    {
      title: 'Where to stop', text: 'Stop when your hips can’t go further back, or before your back rounds. Test with an empty bar: it just clears the safety bars.',
      seconds: 7.8, still: 3, view: RACKED, then: { view: { az: 112, el: 5, dist: 1.9, at: [0.3, 1.16, 0.02] }, from: 0.6 }, pose: () => racked(hinging(1)), caption: () => PAUSED,
      marks: (_rig, t) => (t > 1.4 ? [
        { line: [V(RACK_X, LOWEST - 0.0145, MID), V(RACK_X, SAFETY, MID)] }, ...[LOWEST - 0.0145, SAFETY].map((y): Mark => ({ line: [V(RACK_X, y, 0.02), V(RACK_X, y, 0.09)] })),
        { dot: V(RACK_X, (LOWEST - 0.0145 + SAFETY) / 2, MID), label: 'Small gap', side: 1, dy: 60 },
      ] : []),
    },
    {
      title: 'Stand up', text: 'Push your feet into the floor and drive your hips forward. Breathe out as you finish standing tall.',
      seconds: 5.6, still: 1.3, view: SIDE, pose: (t) => hinging(rise(t)),
      marks: (rig, t) => { const o = rig.F.P.o.clone().add(V(0.2, 0, 0.08)); return [plumb, ...(t > 0.3 && t < 2.3 ? [{ arrow: [o, o.clone().add(V(0, 0, 0.17))] } as Mark] : []), ...knees(rig.F)]; },
    },
    {
      title: 'Rounding your back', text: 'Don’t round your back to get lower. Keep one flat shape and bow less far.',
      seconds: 7.6, still: 2.5, view: SIDE, pose: rounding,
      badge: (t) => (t > 0.6 && t < 4.2 ? 'Mistake' : t > 4.5 ? 'Correct' : null),
      marks: (rig) => [backLine(rig.F)],
    },
    {
      title: 'Put it back', text: 'Walk in until the bar touches both uprights. Bend your knees to lower it, check both hooks, then duck out.',
      seconds: 8, still: 3.3, view: RACKED, then: { view: { ...RACKED, az: 134, el: 8 }, from: 1.8 }, pose: putBack,
      marks: (_rig, t) => (t > 3 && t < 4.6 ? [{ dot: V(RACK_X, HOOKED.y, HOOKED.z), label: 'On both hooks', side: 1, dy: -58 }, { dot: V(-RACK_X, HOOKED.y, HOOKED.z) }] : []),
    },
    {
      title: 'If you get stuck', text: 'Bend your knees until both safety bars hold the bar. Then let go, sink a little and step out to the front.',
      seconds: 7.2, still: 3.1, view: { ...RACKED, az: 74, el: 6, at: [0, 0.84, 0.15] }, pose: failing,
      badge: (t) => (t > 0.5 && t < 1.6 ? 'Stuck' : null),
      marks: (_rig, t) => (t > 2.8 && t < 5.8 ? [{ dot: V(RACK_X, SAFETY, CAUGHT.z), label: 'On both safety bars', side: 1, dy: -70 }] : []),
    },
    {
      title: 'Your turn', text: 'Go far lighter than you squat, or start with a broomstick. Stop if you feel pain in your back.',
      seconds: once + 0.5, still: 3, view: ANGLE, pose: (t) => hinging(t < once ? momentAt(bow, t).depth : 0),
      caption: (t) => { const p = bow.phases[t < once ? momentAt(bow, t).phase : 3]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
