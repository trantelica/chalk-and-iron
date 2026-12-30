import { Quaternion, type Vector3 } from 'three';
import { SIDES, STAND, V, at, both, pitched, type Pose } from '../figure';
import { barbell, box, cyl, group, nearGlass, put } from '../gear';
import { shifted, smooth, type Lesson, type Mark } from '../lesson';
import { along, bodyOf, feetLines, loop, moving as move, once, outer, type Body, type Keys } from '../lesson-kit';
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
const HOOK = squat.pose(DIP).at!.bar.y;
const LOWEST = squat.pose(1).at!.bar.y;
const SAFETY = LOWEST - 0.08;
const RACK_Z = squat.pose(0).at!.bar.z + WALK;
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
/** Under the bar: `lifted` 0 on the hooks to 1 standing tall, then `back` 0 at the rack to 1 after two steps. */
function walking(lifted: number, back: number): Pose {
  const p = squat.pose(DIP * (1 - lifted));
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

// ---- getting under the bar, and out from under it: the bar rests on the rack while the body moves
function moving(keys: Keys, t: number, bar: Vector3, held: boolean): Pose {
  const p = move(keys, t, squat.pose(0));
  p.at = { bar: bar.clone() };
  if (!held) p.at.free = V(0, 0, 0);
  return racked(p);
}
const RACKED_BAR = V(0, HOOK, RACK_Z);
const UNDER = bodyOf(walking(0, 0));
const [NEAR, FAR] = [UNDER.feet[0], UNDER.feet[0] - 0.36];
/** Standing at this place with empty hands. */
const standing = (z: number): Body => { const b = bodyOf(squat.pose(0)); return { ...b, hip: [b.hip[0], b.hip[1] + z], hand: V(0.32, 0.8, z + 0.03), elbow: V(0.3, 0, -1), front: V(-0.1, 0, 1), back: V(0.2, 0, 1), girdle: V(0, 0, 0), feet: [z, z] }; };
const reach = { hand: V(0.37, HOOK, RACK_Z), front: V(0, 1, 0.4), girdle: V(0, 0, 0.02) };
const BEHIND = standing(FAR);
const GRIP: Body = { ...BEHIND, ...reach, elbow: V(0.5, -1, 0), back: V(0, 1, -0.1) };
const DUCK: Body = { ...GRIP, hip: [0.69, FAR - 0.2], lean: 48, neck: 40, elbow: V(0.4, -1, -0.1), back: V(0, 1, -0.4), knee: V(0.12, 0.05, 0.3) };
const PASSING: Body = { ...DUCK, hip: [0.72, FAR + 0.1], elbow: V(0.2, -1, -0.3), back: V(0, 0.7, -0.8), feet: [NEAR, FAR] };
const LOW: Body = { ...UNDER, hip: [UNDER.hip[0] - 0.12, UNDER.hip[1] - 0.03], lean: UNDER.lean + 8, feet: [NEAR, NEAR] };
/** From behind the racked bar to standing under it. */
const ENTER: Keys = [[0.3, BEHIND], [1.3, GRIP], [2.4, DUCK], [3.3, PASSING], [4.2, LOW], [4.9, UNDER]];
const getUnder = (t: number) => moving(ENTER, t, RACKED_BAR, t >= 1.3);
/** Forward to the uprights and down onto the hooks, a pause to check them, then back out the way they came in. */
const DONE = 3.4;
const putBack = (t: number) => (t < DONE ? walking(1 - smooth((t - 2.3) / 0.8), 1 - smooth(t / 2.25)) : moving(ENTER, 4.9 - (t - DONE), RACKED_BAR, t < DONE + 3.6));
/** A rep that fails: up, stuck, down onto the safety bars, hands off, out to the front. */
const SAVED = (() => { let [a, b] = [1, 1.6]; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (squat.pose(m).at!.bar.y - 0.0145 > SAFETY) a = m; else b = m; } return a; })();
const STUCK = 0.66;
const CAUGHT = squat.pose(SAVED).at!.bar;
const ON = bodyOf(squat.pose(SAVED));
const OUT = 0.5;
const SUNK: Body = { ...ON, hip: [ON.hip[0] - 0.035, ON.hip[1]] };
const LET_GO: Body = { ...SUNK, hand: V(0.3, 0.62, 0.42), elbow: V(0.4, -1, -0.2), front: V(0, 0.4, 1), back: V(0.1, 0.8, 0.6), girdle: V(0, 0, 0.02) };
const OUT_LEFT: Body = { ...LET_GO, hip: [0.46, ON.hip[1] + 0.27], lean: 46, hand: V(0.3, 0.55, 0.66), feet: [OUT, 0] };
const OUT_BOTH: Body = { ...OUT_LEFT, hip: [0.52, OUT - 0.26], lean: 44, hand: V(0.3, 0.6, 0.82), feet: [OUT, OUT] };
const ESCAPE: Keys = [[3.1, ON], [3.6, SUNK], [4.1, LET_GO], [4.9, OUT_LEFT], [5.7, OUT_BOTH], [6.8, standing(OUT)]];
function failing(t: number): Pose {
  if (t > 3.1) return moving(ESCAPE, t, CAUGHT, t < 3.6);
  return racked(squat.pose(t < 1.6 ? 1 - (1 - STUCK) * smooth((t - 0.1) / 1.1) : STUCK + (SAVED - STUCK) * smooth((t - 1.6) / 1.4)));
}

/** The shoulder blades, loose and then drawn together under the bar. */
function shelf(t: number): Pose {
  const p = squat.pose(0);
  const u = smooth((t - 1) / 0.9);
  for (const [k] of SIDES) p.arm[k].girdle = [0.016 - 0.024 * u, 0.006 * u, 0.03 - 0.046 * u];
  return p;
}

// ---- timing
const rep = repSeconds(squat);
const depthAt = (t: number) => (t < rep ? momentAt(squat, t).depth : 0);
const wholeRep = (t: number) => {
  const p = t < rep ? squat.phases[momentAt(squat, t).phase] : squat.phases.at(-1)!;
  return `${p.caption}: ${p.caption === 'Stand up' ? 'stay tight, then breathe out' : p.cue.toLowerCase()}`;
};
const sink = once(loop(2.9, 1.7, 1.5, 0), 6.1);
const testing = (t: number) => once(loop(2, 2.2, 1.4, 0), 5.6)(Math.max(0, t - 0.2));
const rise = (t: number) => along([[0.4, 1], [2.6, 0]], t)[0];
/** Two reps that stop at the same spot on the way up, caved in and then right: by this second, how deep and how caved. */
const caving = (t: number) => { const [depth, much] = along([[0, 0, 0], [1.2, 1, 0], [1.3, 1, 0], [2.3, 0.72, 1], [3.4, 0.72, 1], [4.1, 0, 0], [5.2, 1, 0], [5.3, 1, 0], [6.3, 0.72, 0], [7.2, 0.72, 0], [7.8, 0, 0]], t); return { depth, much }; };
const braced = (t: number) => smooth((t - 0.6) / 1.4);

// ---- where things are, for the pointers
const MID = 0.055; // the middle of the foot, forward of the ankle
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
  rests: { hook: V(0, HOOK, RACK_Z), uprights: 1, safety: SAFETY },
  steps: [
    {
      title: 'Set the rack', text: 'Set hooks just below your shoulders. Set safety bars just below the bar’s lowest point.',
      seconds: 5.4, still: 3, view: { ...RACKED, az: 118 }, pose: beside,
      marks: () => [
        { dot: V(RACK_X, HOOK, RACK_Z), label: 'Hooks', side: -1, dy: 46 }, { dot: V(RACK_X, SAFETY, RACK_Z - 0.6), label: 'Safety bars', side: 1, dy: 66 },
        { line: [V(RACK_X, LOWEST, 0.33), V(RACK_X, LOWEST, -0.46)], dash: true, label: 'Bar’s lowest point' },
      ],
    },
    {
      title: 'Test the safety bars', text: 'You’ll check this with an empty bar, or a lighter one. At your lowest, it just clears both.',
      seconds: 6, still: 3.6, view: RACKED, then: { view: { az: 112, el: 5, dist: 1.7, at: [0.3, 0.86, 0.02] }, from: 1.6, until: 4.1 }, pose: (t) => racked(squat.pose(testing(t))),
      marks: (_rig, t) => (testing(t) > 0.97 ? [
        // From the underside of the bar to the top of the near safety bar, with an end mark at each.
        { line: [V(RACK_X, LOWEST - 0.0145, 0.055), V(RACK_X, SAFETY, 0.055)] }, ...[LOWEST - 0.0145, SAFETY].map((y): Mark => ({ line: [V(RACK_X, y, 0.02), V(RACK_X, y, 0.09)] })),
        { dot: V(RACK_X, (LOWEST - 0.0145 + SAFETY) / 2, 0.055), label: 'Small gap', side: 1, dy: 60 },
      ] : [{ dot: V(RACK_X, SAFETY, -0.45), label: 'Safety bars', side: 1, dy: 52 }]),
    },
    { title: 'Get under the bar', text: 'Grip a little wider than your shoulders. Duck under, with both feet under the bar.', seconds: 5.5, still: 2.7, view: RACKED, pose: getUnder },
    {
      title: 'Make a shelf', text: 'Squeeze your shoulder blades together. Rest the bar across your upper traps, below your neck. That’s “high bar.”',
      seconds: 5.6, still: 2.6, view: { az: 154, el: 27, dist: 1.75, at: [0, 1.36, 0] }, pose: shelf,
      marks(rig, t) {
        const [a, b] = [0.085, -0.085].map((x) => squat.pose(0).at!.bar.clone().add(V(x, 0.012, -0.015)));
        const squeezing = t > 0.9;
        return [{ line: [a, b] }, { dot: a, label: 'Muscle, not bone', side: 1, dy: -64 }, { dot: b }, ...(squeezing ? [1, -1].map((x): Mark => ({ arrow: [at(rig.F.C, x * 0.17, 0.13, -0.13), at(rig.F.C, x * 0.085, 0.13, -0.13)] })) : [])];
      },
    },
    {
      title: 'Take it out', text: 'Breathe in and tighten up. Stand to clear both hooks, then take two small steps back.', seconds: 5.7, still: 2.5, view: { ...RACKED, az: 112, el: 7 }, pose: takeOut,
      marks: (_rig, t) => (t > 2 && t < 3.1 ? SIDES.map(([, s]): Mark => ({ dot: V(s * RACK_X, squat.pose(0).at!.bar.y, RACK_Z), ...(s > 0 ? { label: 'Clear of both hooks', side: 1 as const, dy: -58 } : {}) })) : []),
    },
    {
      title: 'Plant your feet', text: 'Feet about shoulder width, toes turned out a little. Keep your whole foot down.',
      seconds: 5, still: 4, view: { az: 0, el: 10, dist: 3.75, at: [0, 0.86, 0] }, then: { view: { az: 0, el: 34, dist: 1.75, at: [0, 0.24, 0.05] }, from: 1.3 }, pose: () => squat.pose(0),
      marks: (rig, t) => [...SIDES.map(([k, s]): Mark => ({ line: [outer(rig.F[`U${k}`].o, s * 0.2), V(s * 0.2, 0.004, 0.02)], dash: true })),
        ...(t > 2.2 ? [...feetLines(squat.pose(0)), { line: [V(-0.2, 0.004, 0.02), V(0.2, 0.004, 0.02)], label: 'Shoulder width' }] : [])],
    },
    {
      title: 'Brace', text: 'Breathe in before every rep. Tighten your middle, as if you’re about to be bumped.',
      seconds: 5.4, still: 4, view: { az: 18, el: 6, dist: 2.5, at: [0, 1.13, 0.03] }, pose: (t) => ({ ...squat.pose(0), brace: braced(t) }),
      marks(rig, t) {
        const grow = 0.012 * braced(t);
        const on = (degrees: number, far: number) => { const a = (degrees * Math.PI) / 180; return at(rig.F.P, Math.sin(a) * (0.172 + grow + far), 0.15, Math.cos(a) * (0.125 + grow + far)); };
        return [{ line: Array.from({ length: 21 }, (_, n) => on(-80 + n * 9, 0)), dash: true }, ...[-76, 102].map((g): Mark => ({ arrow: [on(g, 0.035 + grow), on(g, 0.105 + grow)] }))];
      },
    },
    {
      title: 'Sit down', text: 'Bend your hips and knees together. Stop with your thighs about level, or sooner if your back rounds.',
      seconds: 6.4, still: 3.4, view: SIDE, pose: (t) => squat.pose(sink(t)),
      marks(rig, t) {
        const [hip, knee] = [outer(rig.F.TL.o, 0.2), outer(rig.F.SL.o, 0.2)];
        return [
          { line: [V(0, 1.62, MID), V(0, 0.004, MID)], dash: true }, { dot: squat.pose(sink(t)).at!.bar.clone(), label: 'Bar', side: 1, dy: -30 }, { dot: V(0, 0.004, MID), label: 'Mid-foot', side: 1, dy: -4 },
          { dot: hip }, { dot: knee }, ...(sink(t) > 0.93 ? [{ line: [knee, hip], label: 'Thighs about level', up: 30 }] : []),
        ];
      },
    },
    {
      title: 'Knees follow toes', text: 'Keep your knees moving with your toes. If they cave in, reset or use less weight.',
      seconds: 8, still: 6.8, view: { az: 0, el: 14, dist: 3.75, at: [0, 0.88, 0] }, pose: (t) => { const c = caving(t); return cave(squat.pose(c.depth), c.much); },
      badge: (t) => (t > 1.3 && t < 3.8 ? 'Mistake' : t > 5.2 ? 'Correct' : null),
      marks(rig, t) { const bad = caving(t).much > 0.3; return [...SIDES.map(([k]): Mark => ({ ring: rig.F[`S${k}`].o.clone(), r: 0.085, bad })), ...feetLines(squat.pose(0))]; },
    },
    {
      title: 'Stand up', text: 'Push the floor away. Hips and chest rise together. Breathe out as you finish.',
      seconds: 5, still: 1.4, view: SIDE, pose: (t) => squat.pose(rise(t)),
      marks: (rig, t) => (t > 2.5 ? [] : [outer(rig.F.TL.o, 0.2), outer(rig.F.UL.o, 0.25)].flatMap((o): Mark[] => [{ arrow: [o, o.clone().add(V(0, 0.13, 0))] }, { dot: o }])),
    },
    {
      title: 'Put it back', text: 'Walk in until the bar touches both uprights. Lower it, check both hooks, then duck out.',
      seconds: 8, still: 3.3, view: RACKED, then: { view: { ...RACKED, az: 134, el: 8 }, from: 1.8 }, pose: putBack,
      marks: (_rig, t) => (t > 3 && t < 4.6 ? [{ dot: V(RACK_X, HOOK, RACK_Z), label: 'On both hooks', side: 1, dy: -58 }, { dot: V(-RACK_X, HOOK, RACK_Z) }] : []),
    },
    {
      title: 'If you get stuck', text: 'Stay tight and lower onto both safety bars. Once they hold it, duck forward and step clear. Practice with an empty bar.',
      seconds: 7, still: 3.3, view: { ...RACKED, az: 74, el: 6, at: [0, 0.84, 0.12] }, pose: failing,
      badge: (t) => (t > 0.7 && t < 1.7 ? 'Stuck' : null),
      marks: (_rig, t) => (t > 3 && t < 5.8 ? [{ dot: V(RACK_X, SAFETY, CAUGHT.z), label: 'On both safety bars', side: 1, dy: -70 }] : []),
    },
    {
      title: 'Your turn', text: 'Start with an empty bar, or a lighter one. Stop if you feel pain.',
      seconds: 5, still: 3.2, view: { ...RACKED, az: 98, el: 0.5, dist: 4.2, at: [0, 0.9, 0.05] }, pose: (t) => racked(squat.pose(depthAt(t))), caption: wholeRep,
      marks: (_rig, t) => (depthAt(t) > 0.9 ? [{ dot: V(RACK_X, SAFETY, -0.28), label: 'Safety bars', side: 1, dy: 52 }] : []),
    },
  ],
};
