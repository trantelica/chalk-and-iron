import { flatBench } from '../bench';
import { LEN, SIDES, V, at, gripOf, rad, skeleton, type Frames, type Pose } from '../figure';
import { beforeBench } from '../floor-bells';
import { group } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { BELL_FLOOR, along, bells, bodyOf, moving as move, outer, withBells, type Body, type Keys } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { SMALL, lift as curl, wristCurl } from '../lifts/dumbbell-wrist-curl';

export const rep = (d: number, up = 0): Pose => { const p = withBells(wristCurl(d, up)); p.at!.sat = V(0, 0, 0); return p; };
/** Where in the rep the wrists are straight: the knuckles in line with the forearms, which slope a little down. */
const SLOPE = (() => { const p = wristCurl(0.5); const A = p.arm.L.hand.clone().sub(skeleton(p).AL.o); return Math.atan2(A.y, A.z); })();
const LEVEL = (SLOPE / rad(1) + 34) / 77;

// ---- standing in front of the end of the bench, sitting down on it, and forward until the forearms lie on the thighs
const SETTLED = wristCurl(LEVEL);
const FEET = SETTLED.leg.L.ankle.z;
const RESTING: Body = (() => {
  const p = wristCurl(LEVEL);
  const F = skeleton(p);
  for (const [k] of SIDES) { const a = p.arm[k]; a.elbow = F[`A${k}`].o.clone(); a.hand = a.hand.clone().add(a.hand.clone().sub(a.elbow).setLength(LEN.fore - LEN.wrist)); a.pole = a.knuckles = undefined; }
  return { ...bodyOf(p), thumb: V(1, 0, 0) };
})();
const STANDING: Body = { ...RESTING, hip: [0.888, FEET - 0.015], lean: 2, bend: 0, neck: 0, hand: V(0.28, 0.755, FEET), elbow: V(0.3, 0, -1), front: V(0, 0, 1), back: V(1, 0, 0), thumb: V(0, 0, 1), girdle: V(0, 0, 0), knee: V(0.25, 0.2, 1) };
const SITTING_DOWN: Body = { ...STANDING, hip: [0.69, 0], lean: 36, neck: 10, hand: V(0.33, 0.57, 0.2) };
const SEATED: Body = { ...STANDING, hip: [0.527, -0.2], lean: 6, neck: 2, hand: V(0.33, 0.425, -0.08), knee: RESTING.knee };
/** Up over the outside of the thighs, the forearms coming down onto them. */
const OVER: Body = { ...RESTING, lean: 24, hand: V(0.33, 0.7, 0.2), elbow: V(0.8, -0.3, -0.6), front: V(0, 0.6, 0.8), back: V(0.6, -0.8, 0), thumb: V(0.5, 0.55, 0.5) };
/** One step clear of the bench, a dumbbell outside each foot. */
const { getting: gets, GOT } = beforeBench(STANDING, SETTLED, { spot: V(0.3, BELL_FLOOR * SMALL, FEET + 0.3), hang: 0.315, low: 0.385 });
const getting = (t: number): Pose => {
  const p = byWrist(gets(t));
  // The fingers close (and open) around the handle while it lies still, and open wide only as the hands rise off it.
  if (t < 1.9) for (const [k] of SIDES) p.arm[k].loose = t >= 1.6 ? 0.5 * (1 - smooth((t - 1.6) / 0.3)) : Math.min(1, 0.5 + (1.6 - t) * 2);
  return p;
};
const SIT: Keys = [[0.3, STANDING], [1.5, SITTING_DOWN], [2.6, SEATED]];
const FORWARD: Keys = [[0.3, SEATED], [1.6, OVER], [2.9, RESTING]];
/** `square` turns the knuckles from the line of the forearm (0) to straight ahead (1), as the rep has them. */
function moving(keys: Keys, t: number, sat = true, square = 0): Pose {
  const p = withBells(byWrist(move(keys, t, SETTLED), square));
  if (sat) p.at!.sat = V(0, 0, 0);
  return p;
}
/** The same arm, said by its wrist, as the rep says it. */
function byWrist(bare: Pose, square = 0): Pose {
  const F = skeleton(bare);
  for (const [k] of SIDES) { const a = bare.arm[k]; a.elbow = F[`A${k}`].o.clone(); a.knuckles = a.hand.clone().sub(a.elbow).normalize(); a.hand = a.hand.clone().addScaledVector(a.knuckles, LEN.wrist - LEN.fore); a.knuckles.lerp(V(0, Math.sin(SLOPE), Math.cos(SLOPE)), square).normalize(); }
  return bare;
}
const LAID = 2.9;
const laying = (t: number) => (t >= LAID ? rep(LEVEL) : moving(FORWARD, t, true, smooth((t - 1.6) / 1.3)));

// ---- what each step plays
const first = (t: number) => rep(along([[0.4, LEVEL], [1.9, 0]], t)[0]);
const up = (t: number) => rep(along([[0.5, 0], [2, 1]], t)[0]);
const down = (t: number) => rep(along([[0.4, 1], [2.5, 0]], t)[0]);
/** The forearms come up off the thighs to help; then a clean rep. */
const lifting = (t: number) => { const [d, off] = along([[0.3, 0, 0], [1.6, 1, 0.12], [2.5, 1, 0.12], [3.9, 0, 0], [4.2, 0, 0], [5.6, 1, 0], [6.1, 1, 0], [8, 0, 0]], t); return rep(d, off); };
const stuck = (t: number) => rep(along([[0.2, 0], [1.2, 0.58], [2, 0.48], [3.6, 0], [3.9, 0], [4.8, LEVEL]], t)[0]);
const STOOD_UP = 5.3;
const finishing = (t: number): Pose => {
  if (t < 0.6) return rep(along([[0, 0], [0.6, LEVEL]], t)[0]);
  if (t < 3.3) return laying(2.9 - (t - 0.6));
  if (t < STOOD_UP) return moving(SIT, 2.6 - ((t - 3.3) / 2) * 2.3, t < 3.4);
  return getting(Math.max(1.35, GOT - (t - STOOD_UP) * 1.1));
};

const once = repSeconds(curl);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...curl.view };
const ROOM: View = { az: 56, el: 12, dist: 4, at: [0, 0.8, 0] };
const SIDE: View = { az: 90, el: 7, dist: 1.9, at: [0, 0.66, 0.14] };
const X = 0.24;
const forearm = (F: Frames): Mark => ({ line: [outer(F.AL.o, X), outer(F.WL.o, X)] });
/** The way the fist goes as the wrist bends up. */
const arrow = (p: Pose, way: 1 | -1): Mark => { const k = p.arm.L.knuckles!; const o = gripOf(p.arm.L).setX(X + 0.06); return { arrow: [o, o.clone().addScaledVector(V(0, k.z, -k.y), 0.13 * way)] }; };

export const lesson: Lesson = {
  name: curl.name,
  lift: {
    ...curl,
    gear(m) {
      const bench = flatBench(m);
      bench.position.z = -0.1;
      const pair = bells(m, SMALL);
      return { root: group(bench, pair.root), parts: { bench, ...pair.parts }, move: pair.move };
    },
  },
  rests: { bells: BELL_FLOOR * SMALL },
  steps: [
    {
      title: 'Pick them up', text: 'Use two light dumbbells. Bend your hips and knees, back flat, thumbs wrapped. Stand up with your legs.',
      seconds: 6.6, still: 2.4, view: { az: 52, el: 14, dist: 1.9, at: [0.14, 0.3, 0.5] }, then: { view: ROOM, from: 2.7 }, pose: (t) => getting(t < 2.4 ? t - 0.3 : t < 3.1 ? 2.1 : t - 1),
      marks: (_rig, t) => (t > 2 && t < 3 ? [{ dot: V(0.3, 0.09, FEET + 0.33), label: 'Thumb around', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Sit down', text: 'Sit on the end of a bench, a dumbbell in each hand. Feet flat, shoulder width apart.',
      seconds: 5.4, still: 3.4, view: ROOM, pose: (t) => moving(SIT, t, t > 2.55),
      marks: (rig, t) => (t > 2.9 ? SIDES.map(([k]): Mark => ({ dot: at(rig.F[`F${k}`], 0, -0.06, 0.06), ...(k === 'L' ? { label: 'Feet flat', side: 1, dy: 26 } : {}) })) : []),
    },
    {
      title: 'Rest your forearms', text: 'Lean forward. Lay your forearms along your thighs, palms up, with your wrists just past your knees.',
      seconds: 6, still: 4.4, view: ANGLE, then: { view: { ...SIDE, az: 78, dist: 2.3 }, from: 2.9 }, pose: laying,
      marks: (rig, t) => (t > 3.4 ? [forearm(rig.F), { dot: outer(rig.F.WL.o, X), label: 'Just past your knee', side: -1, dy: -130 }] : []),
    },
    {
      title: 'Get set', text: 'Keep your back long and your shoulders relaxed. Grip firmly. Slowly lower your hands just below your wrists.',
      seconds: 6.4, still: 4.2, view: SIDE, pose: (t) => ({ ...first(t - 1.6), brace: smooth((t - 0.4) / 1) }),
      marks: (rig, t) => (t > 3.6 ? [forearm(rig.F), { dot: outer(rig.F.WL.o, X), label: 'Hand below wrist', side: -1, dy: -130 }] : []),
    },
    {
      title: 'Curl', text: 'Breathe out. Bend only your wrists. Bring your knuckles up only as far as feels comfortable, and hold briefly.',
      seconds: 6, still: 3.6, view: SIDE, pose: up, caption: (t) => (t > 2.2 ? PAUSED : ''),
      marks: (rig, t) => [forearm(rig.F), ...(t > 0.6 && t < 1.9 ? [arrow(up(t), 1)] : t > 2.8 ? [{ dot: rig.F.AL.o.clone().lerp(rig.F.WL.o, 0.3).setX(X), label: 'Forearm', side: -1, dy: -130 } as Mark] : [])],
    },
    {
      title: 'Lower', text: 'Breathe in. Take two seconds to lower your hands a little below your wrists. Don’t let the weights drop.',
      seconds: 6.2, still: 1.6, view: SIDE, pose: down,
      marks: (rig, t) => [forearm(rig.F), ...(t > 0.6 && t < 2.2 ? [arrow(down(t), -1)] : [])],
    },
    {
      title: 'Lifting your forearms', text: 'Don’t lift your forearms to help. Keep them resting on your thighs. If you can’t, use less weight.',
      seconds: 8.2, still: 2, view: SIDE, pose: lifting,
      badge: (t) => (t < 3.7 ? 'Mistake' : t > 4 ? 'Correct' : null),
      marks: (rig) => [forearm(rig.F), { line: [outer(rig.F.TL.o.clone().lerp(rig.F.SL.o, 0.3), X).add(V(0, 0.07, 0)), outer(rig.F.SL.o, X).add(V(0, 0.07, 0))], dash: true }],
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Lower slowly, keep your grip closed, then straighten your wrists. Use less weight next time.',
      seconds: 6.2, still: 1.6, view: { ...SIDE, az: 70, el: 14, dist: 1.7 }, pose: stuck, badge: (t) => (t > 0.9 && t < 2.2 ? 'Stuck' : null),
    },
    {
      title: 'Finish safely', text: 'Straighten your wrists and sit up, weights by your sides. Stand, bend your hips and knees to set them down, then let go.',
      seconds: STOOD_UP + 3.3, still: STOOD_UP + 2.9, view: ANGLE, then: { view: { ...ROOM, at: [0, 0.76, 0.15] }, from: 1.6 }, pose: finishing,
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Stop if you feel pain in your wrists or elbows.',
      seconds: once * 2 + 2, still: 1.3, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(curl, t % once).depth : along([[0.1, 0], [1.1, LEVEL]], t - once * 2)[0]),
      caption: (t) => { if (t >= once * 2) return 'Finished? Straighten your wrists, then sit up'; const p = curl.phases[momentAt(curl, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
