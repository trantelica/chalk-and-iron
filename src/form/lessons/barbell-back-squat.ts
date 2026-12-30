import { Quaternion, type Vector3 } from 'three';
import { SIDES, STAND, V, at, both, pitched, type Pose } from '../figure';
import { barbell, box, cyl, group, nearGlass, put } from '../gear';
import { shifted, smooth, type Lesson, type Mark } from '../lesson';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as squat } from '../lifts/barbell-back-squat';

/** Knees falling inward, 0 to 1: each knee swings about the line from hip to ankle, so the legs keep their length. */
function cave(p: Pose, much: number): Pose {
  if (!much) return p;
  const P = pitched(p.hip, p.pelvis);
  for (const [k, s] of SIDES) {
    const leg = p.leg[k];
    const hip = at(P, s * 0.09, 0, 0);
    const axis = leg.ankle.clone().sub(hip).normalize();
    const arm = leg.knee!.clone().sub(hip);
    const turned = (a: number) => arm.clone().applyQuaternion(new Quaternion().setFromAxisAngle(axis, a)).add(hip);
    leg.knee = turned((turned(0.1).x * s < turned(-0.1).x * s ? 1 : -1) * much * 0.4);
  }
  return p;
}

// ---- the rack: hooks a little below the standing bar, safety bars a little below its lowest point
const WALK = 0.34; // how far the lifter steps back
const DIP = 0.2; // how deep they stand under the bar while it is still on the hooks
export const HOOK = squat.pose(DIP).at!.bar.y;
const LOWEST = squat.pose(1).at!.bar.y;
export const SAFETY = LOWEST - 0.08;
export const RACK_Z = squat.pose(0).at!.bar.z + WALK;
const RACK_X = 0.565;
/** A pose that names the rack is a pose with the rack in the picture. */
const racked = (p: Pose): Pose => { p.at!.rack = V(0, 0, 0); return p; };

/** Standing beside the racked bar, arms down: the bar's height against the shoulders. */
function beside(): Pose {
  const free: Pose = {
    ...STAND, hip: STAND.hip.clone(),
    arm: both((_s, k) => ({ ...STAND.arm[k], hand: STAND.arm[k].hand.clone() })), leg: both((_s, k) => ({ ...STAND.leg[k], ankle: STAND.leg[k].ankle.clone() })),
  };
  const p = shifted(free, V(0, 0, RACK_Z - 0.36));
  p.at = { bar: V(0, HOOK, RACK_Z) };
  return racked(p);
}
/** Under the bar: `lifted` 0 on the hooks to 1 standing tall, then `back` 0 at the rack to 1 after two steps. `duck` 1 is out from under it. */
function walking(lifted: number, back: number, duck = 0): Pose {
  const held = squat.pose(DIP * (1 - lifted));
  const p = squat.pose(DIP * (1 - lifted) + 0.17 * duck);
  // Ducking out from under it: the hooks have the bar, so it stays where it is.
  if (duck) { p.at!.bar = held.at!.bar; for (const [k] of SIDES) p.arm[k].hand = held.arm[k].hand; }
  const z = WALK * (1 - back);
  const by = V(0, -0.034 * Math.sin(Math.PI * back), z);
  // Which way each knee bends off the line from hip to ankle: kept while stepping, so no knee jumps as the walk begins or ends.
  const P = pitched(p.hip, p.pelvis);
  for (const [k, s] of SIDES) p.leg[k].pole = p.leg[k].knee!.clone().sub(at(P, s * 0.09, 0, 0).lerp(p.leg[k].ankle, 0.5));
  p.hip.add(by);
  p.at!.bar.add(by);
  for (const [k] of SIDES) {
    p.arm[k].hand.add(by);
    // One foot, then the other.
    const u = smooth((back - (k === 'L' ? 0.02 : 0.52)) / 0.46);
    const g = p.leg[k];
    g.knee = undefined;
    g.ankle = g.ankle.clone().add(V(0, 0.035 * Math.sin(Math.PI * u), WALK * (1 - u)));
  }
  return racked(p);
}
/** On the hooks, up, two steps back, wait. */
const takeOut = (t: number) => walking(smooth((t - 1.2) / 1), smooth((t - 2.8) / 2.2));
/** The other way: forward to the uprights, down onto the hooks, then out from under the bar. */
const putBack = (t: number) => (t < 5.4 ? takeOut(5.4 - t) : walking(0, 0, smooth((t - 5.6) / 0.9)));

/** The shoulder blades, loose and then drawn together under the bar. */
function shelf(t: number): Pose {
  const p = squat.pose(0);
  const u = smooth(((t % 4) - 0.9) / 0.9) * (1 - smooth(((t % 4) - 3.5) / 0.5));
  for (const [k] of SIDES) p.arm[k].girdle = [0.016 - 0.024 * u, 0.006 * u, 0.03 - 0.046 * u];
  return p;
}

// ---- timing
const rep = repSeconds(squat);
const depthAt = (t: number) => momentAt(squat, t).depth;
const wholeRep = (t: number) => {
  const p = squat.phases[momentAt(squat, t).phase];
  return `${p.caption}: ${p.caption === 'Stand up' ? 'stay tight, then breathe out' : p.cue.toLowerCase()}`;
};
/** Down, hold, up, as one easy loop. */
const loop = (down: number, hold: number, up: number, rest: number) => (t: number) => {
  const x = t % (down + hold + up + rest);
  return x < down ? smooth(x / down) : x < down + hold ? 1 : x < down + hold + up ? 1 - smooth((x - down - hold) / up) : 0;
};
const sink = loop(2.4, 1.8, 1.6, 0.4);
const toDepth = loop(2.4, 3.2, 1.6, 0.8);
const rise = (t: number) => { const x = t % 3.6; return x < 0.7 ? 1 : x < 2.3 ? 1 - smooth((x - 0.7) / 1.6) : x < 2.9 ? 0 : smooth((x - 2.9) / 0.7); };
/** Two reps that stop at the same spot on the way up, caved in and then right: [by this second, depth, caving]. */
const CAVE: [number, number, number][] = [[0, 0, 0], [1.5, 1, 0], [1.9, 1, 0], [2.7, 0.72, 1], [4.4, 0.72, 1], [5.3, 0, 0], [6.8, 1, 0], [7.2, 1, 0], [8, 0.72, 0], [9.7, 0.72, 0], [10.6, 0, 0], [11.4, 0, 0]];
function caving(t: number): { depth: number; much: number } {
  const x = t % 11.4;
  let i = 1;
  while (i < CAVE.length - 1 && x > CAVE[i][0]) i++;
  const [a, b] = [CAVE[i - 1], CAVE[i]];
  const u = smooth((x - a[0]) / (b[0] - a[0]));
  return { depth: a[1] + (b[1] - a[1]) * u, much: a[2] + (b[2] - a[2]) * u };
}
const braced = (t: number) => smooth((t - 0.8) / 1.6);

// ---- where things are, for the pointers
const MID = 0.055; // the middle of the foot, forward of the ankle
/** Floor lines from under the heel through the second toe. */
const feet = (p: Pose): Mark[] => SIDES.map(([k]) => {
  const g = p.leg[k];
  const o = g.ankle.clone().setY(0.004);
  return { line: [o.clone().addScaledVector(g.toe, -0.07), o.clone().addScaledVector(g.toe, 0.34)], end: true };
});
const outer = (v: Vector3, x: number) => v.clone().setX(x);

const WHOLE: View = { az: 48, el: 9, dist: 3.75, at: [0, 0.93, 0] };
const SIDE: View = { az: 90, el: 3, dist: 3.65, at: [0, 0.86, 0] };
const RACKED: View = { az: 101, el: 4, dist: 4, at: [0, 0.84, 0.08] };

export const lesson: Lesson = {
  name: squat.name,
  lift: {
    ...squat,
    gear(m) {
      const bar = barbell(m, []); // empty, as the lesson says to start
      const [left, right] = ([1, -1] as const).map((s) => group(
        box(0.06, 1.56, 0.06, m.frame, s * RACK_X, 0.78, RACK_Z + 0.045), box(0.06, 0.04, 1.33, m.frame, s * RACK_X, 0.02, RACK_Z - 0.26), box(0.05, SAFETY, 0.05, m.frame, s * RACK_X, SAFETY / 2, RACK_Z - 0.9),
        box(0.05, 0.03, 0.09, m.steel, s * RACK_X, HOOK - 0.0295, RACK_Z), box(0.05, 0.055, 0.012, m.steel, s * RACK_X, HOOK - 0.005, RACK_Z - 0.04),
        box(0.045, 0.045, 0.98, m.steel, s * RACK_X, SAFETY - 0.0225, RACK_Z - 0.42),
      ));
      const rack = group(left, right, put(cyl(0.025, RACK_X * 2, m.frame, 'x'), 0, 0.025, RACK_Z + 0.38));
      const see = nearGlass(left, right, 0.35);
      return {
        root: group(bar.root, rack), parts: { bar: bar.root, rack },
        move(p, _F, eye) { bar.root.position.copy(p.at!.bar); rack.visible = !!p.at!.rack; see(eye); },
      };
    },
  },
  steps: [
    {
      title: 'Barbell back squat', text: 'This is the high-bar squat. Watch one full rep. The highlighted muscles do most of the work.',
      seconds: rep * 1.5, still: 3.2, view: WHOLE, pose: (t) => squat.pose(depthAt(t)), caption: wholeRep,
      marks: (rig) => [{ dot: at(rig.F.TR, 0, 0.27, 0.07), label: 'Quads', side: -1 }, { dot: rig.tubes.find((x) => x.muscle === 'glutes' && x.side === 'L')!.mid.clone(), label: 'Glutes', side: 1 }],
    },
    {
      title: 'Set the rack', text: 'Hooks a little below shoulder height. Safety bars just under the lowest point the bar reaches. Test it with an empty bar.',
      seconds: 9, still: 3, view: { ...RACKED, az: 118 }, pose: beside,
      marks: () => [
        { dot: V(RACK_X, HOOK, RACK_Z), label: 'Hooks', side: -1, dy: 46 }, { dot: V(RACK_X, SAFETY, RACK_Z - 0.6), label: 'Safety bars', side: 1, dy: 66 },
        { line: [V(RACK_X, LOWEST, 0.33), V(RACK_X, LOWEST, -0.46)], dash: true, label: 'Bar’s lowest point' },
      ],
    },
    {
      title: 'Make a shelf', text: 'Grip evenly, outside your shoulders. Squeeze your shoulder blades together. Rest the bar on the muscle just below your neck.',
      seconds: 8, still: 2.6, view: { az: 180, el: 12, dist: 1.75, at: [0, 1.33, 0] }, pose: shelf,
      marks(rig, t) {
        const [a, b] = [0.085, -0.085].map((x) => squat.pose(0).at!.bar.clone().add(V(x, 0.012, -0.015)));
        const squeezing = t % 4 > 0.8 && t % 4 < 3.5;
        return [{ line: [a, b] }, { dot: a, label: 'Muscle, not bone', side: 1, dy: -64 }, { dot: b }, ...(squeezing ? [1, -1].map((x): Mark => ({ arrow: [at(rig.F.C, x * 0.17, 0.13, -0.13), at(rig.F.C, x * 0.085, 0.13, -0.13)] })) : [])];
      },
    },
    { title: 'Take it out', text: 'Tighten your middle. Stand up to clear both hooks, then take two small steps back.', seconds: 7, still: 3.6, view: RACKED, pose: takeOut },
    {
      title: 'Plant your feet', text: 'Stand about shoulder width. Turn your toes out a little. Keep your whole foot down.',
      seconds: 8, still: 5, view: { az: 0, el: 10, dist: 3.75, at: [0, 0.86, 0] }, then: { view: { az: 0, el: 34, dist: 1.75, at: [0, 0.24, 0.05] }, from: 2.4 }, pose: () => squat.pose(0),
      marks: (rig, t) => (t < 2.4 ? SIDES.map(([k, s]) => ({ line: [outer(rig.F[`U${k}`].o, s * 0.2), V(s * 0.2, 0.004, 0.02)], dash: true }))
        : t > 3.4 ? [...feet(squat.pose(0)), { line: [V(-0.175, 0.004, -0.17), V(0.175, 0.004, -0.17)], label: 'Shoulder width' }] : []),
    },
    {
      title: 'Brace', text: 'Breathe in and tighten your whole middle, as if you’re about to be bumped. Stay tight. Do it again before every rep.',
      seconds: 8, still: 4, view: { az: 18, el: 6, dist: 2.5, at: [0, 1.13, 0.03] }, pose: (t) => ({ ...squat.pose(0), brace: braced(t) }),
      marks(rig, t) {
        const grow = 0.012 * braced(t);
        const on = (degrees: number, far: number) => { const a = (degrees * Math.PI) / 180; return at(rig.F.P, Math.sin(a) * (0.172 + grow + far), 0.15, Math.cos(a) * (0.125 + grow + far)); };
        return [{ line: Array.from({ length: 21 }, (_, n) => on(-80 + n * 9, 0)), dash: true }, ...[-76, 102].map((g): Mark => ({ arrow: [on(g, 0.035 + grow), on(g, 0.105 + grow)] }))];
      },
    },
    {
      title: 'Sit down', text: 'Lower under control, bending your hips and knees together. Your chest will lean forward naturally.',
      seconds: 6.2, still: 3, view: { ...SIDE, az: 68, el: 5 }, pose: (t) => squat.pose(sink(t)),
      marks: (rig) => [{ dot: outer(rig.F.TL.o, 0.2), label: 'Hips', side: 1, dy: -26 }, { dot: outer(rig.F.SL.o, 0.3), label: 'Knees', side: -1, dy: 30 }],
    },
    {
      title: 'Knees caving in', text: 'Keep your knees pointing the same way as your toes. If they cave in, use less weight.',
      seconds: 11.4, still: 8.8, view: { az: 0, el: 14, dist: 3.75, at: [0, 0.88, 0] }, pose: (t) => { const c = caving(t); return cave(squat.pose(c.depth), c.much); },
      badge: (t) => (caving(t).much > 0.3 ? 'Mistake' : t % 11.4 > 6.8 ? 'Correct' : null),
      marks(rig, t) { const bad = caving(t).much > 0.3; return [...SIDES.map(([k]): Mark => ({ ring: rig.F[`S${k}`].o.clone(), r: 0.085, bad })), ...feet(squat.pose(0))]; },
    },
    {
      title: 'How low to go', text: 'Stop when your thighs are about level, or sooner if your back starts to round. Keep the bar over mid-foot.',
      seconds: 9.3, still: 4, view: SIDE, pose: (t) => squat.pose(toDepth(t)),
      marks(rig, t) {
        const [hip, knee] = [outer(rig.F.TL.o, 0.2), outer(rig.F.SL.o, 0.2)];
        return [
          { line: [V(0, 1.62, MID), V(0, 0.004, MID)], dash: true }, { dot: squat.pose(toDepth(t)).at!.bar.clone(), label: 'Bar', side: 1, dy: -30 }, { dot: V(0, 0.004, MID), label: 'Mid-foot', side: 1, dy: -4 },
          { dot: hip }, { dot: knee }, ...(toDepth(t) > 0.93 ? [{ line: [knee, hip], label: 'Hips level with knees', up: 30 }] : []),
        ];
      },
    },
    {
      title: 'Stand up', text: 'Stay tight and push the floor away. Hips and chest rise together. Breathe out as you finish.',
      seconds: 7.2, still: 1.8, view: SIDE, pose: (t) => squat.pose(rise(t)),
      marks: (rig, t) => (t % 3.6 > 2.6 ? [] : [outer(rig.F.TL.o, 0.2), outer(rig.F.UL.o, 0.25)].flatMap((o): Mark[] => [{ arrow: [o, o.clone().add(V(0, 0.13, 0))] }, { dot: o }])),
    },
    {
      title: 'Put it back', text: 'Walk forward until the bar touches the uprights. Bend your knees to lower it. Check both hooks before letting go.',
      seconds: 8.5, still: 7.6, view: RACKED, pose: putBack,
      marks: (_rig, t) => (t > 4.4 ? [{ dot: V(RACK_X, HOOK, RACK_Z), label: 'On the hooks', side: 1, dy: -58 }] : []),
    },
    {
      title: 'Your turn', text: 'Start with an empty bar, or a lighter one. Can’t stand up? Lower the bar onto the safety bars. Stop if you feel pain.',
      seconds: rep * 2, still: 3.2, view: { ...RACKED, az: 98, el: 0.5, dist: 4.2, at: [0, 0.9, 0.05] }, pose: (t) => racked(squat.pose(depthAt(t))), caption: wholeRep,
      marks: (_rig, t) => (depthAt(t) > 0.9 ? [{ dot: V(RACK_X, SAFETY, -0.28), label: 'Safety bars', side: 1, dy: 52 }] : []),
    },
  ],
};
