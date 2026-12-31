import { Matrix4, Quaternion, type Vector3 } from 'three';
import { LEN, V, at, lerp, pitched, rad, skeleton, toeDir, type Frames, type Leg, type Pose } from '../figure';
import { smooth, type Lesson, type Mark } from '../lesson';
import { BELL_FLOOR, along, flow, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as row } from '../lifts/dumbbell-one-arm-row';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** The dumbbell goes with the right fist, its handle front to back. */
function withBell(p: Pose, where = p.arm.R.hand): Pose {
  p.at = { ...p.at, dumbbell: where.clone(), right: where.clone(), 'right end': where.clone().add(V(0, 0, 0.1)), sat: V(0, 0, 0) };
  return p;
}
const rep = (d: number) => withBell(row.pose(d));
const HANG = row.pose(0);

// ---- getting on and off: standing beside the bench, down to the dumbbell, up again bent over, then the knee
const ON_FLOOR = V(-0.52, BELL_FLOOR, 0.08);
interface Key { hip: Vector3; lean: number; head: number; left: Vector3; leftPole: Vector3; /** The left hand hangs (0) or lies flat (1). */ flat: number; right: Vector3; rightPole: Vector3; girdle: Vector3 }
const PLANTED = HANG.arm.L.hand;
const STOOD: Key = { hip: V(-0.255, 0.911, -0.1), lean: -1, head: 0, left: V(0.01, 0.84, -0.06), leftPole: V(0.4, 0, -1), flat: 0, right: V(-0.545, 0.775, -0.06), rightPole: V(-0.4, 0, -1), girdle: V(0, 0, 0) };
const LOW: Key = { hip: V(-0.25, 0.462, -0.37), lean: 67, head: 40, left: PLANTED, leftPole: V(0.2, 0.2, -1), flat: 1, right: ON_FLOOR, rightPole: V(-0.5, 0, -1), girdle: V(0, 0, 0) };
const BENT: Key = { hip: V(-0.18, 0.853, -0.09), lean: 77, head: 66, left: PLANTED, leftPole: V(0.35, 0, -1), flat: 1, right: V(-0.385, 0.375, 0.36), rightPole: V(-0.3, 0, -1), girdle: V(0.006, 0.01, 0.015) };
const KNELT: Key = { hip: HANG.hip, lean: HANG.pelvis, head: HANG.head, left: PLANTED, leftPole: HANG.arm.L.pole!, flat: 1, right: HANG.arm.R.hand, rightPole: V(-0.3, 0, -1), girdle: V(...HANG.arm.R.girdle!) };
const list = (k: Key) => [...k.hip.toArray(), k.lean, k.head, ...k.left.toArray(), ...k.leftPole.toArray(), k.flat, ...k.right.toArray(), ...k.rightPole.toArray(), ...k.girdle.toArray()];
const hung = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(V(0, 0, 1), V(0, -1, 0), V(1, 0, 0)));
const level = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0)));
function open(u: number) { const q = hung.clone().slerp(level, u); return { fingers: V(0, 1, 0).applyQuaternion(q), back: V(0, 0, 1).applyQuaternion(q) }; }
const LEFT_FOOT = V(-0.15, 0.08, -0.12);
const RIGHT_FOOT = V(-0.36, 0.08, -0.12);
const planted = (s: number, ankle: Vector3): Leg => ({ ankle: ankle.clone(), pole: V(s < 0 ? -0.1 : -0.03, 0, 1), toe: toeDir(s, s < 0 ? 12 : 3) });
function lifter(keys: [number, Key][], t: number, leg: (hip: Vector3) => Pose['leg'], held: boolean): Pose {
  const n = flow(keys.map(([when, k]) => [when, list(k)]), t);
  const v = (i: number) => V(n[i], n[i + 1], n[i + 2]);
  const hip = v(0);
  const p: Pose = {
    hip, pelvis: n[3], chest: n[3], head: n[4], leg: leg(hip),
    arm: { L: { hand: v(5), pole: v(8), front: V(0, 0, 1), flat: true, open: open(Math.min(1, Math.max(0, n[11]))) }, R: { hand: v(12), pole: v(15), girdle: [n[18], n[19], n[20]], front: V(0, 0, 1) } },
  };
  withBell(p, held ? p.arm.R.hand : ON_FLOOR);
  if (!held) p.at!.free = V(0, 0, 0);
  return p;
}
const both = (): Pose['leg'] => ({ L: planted(1, LEFT_FOOT), R: planted(-1, RIGHT_FOOT) });
const TAKES = 3.3;
/** Down with one hand on the bench; the other closes on the dumbbell at 3.3 seconds. */
function reaching(t: number): Pose {
  const p = lifter([[0.3, STOOD], [2.9, LOW]], t, both, t >= TAKES);
  // The arm swings down about its shoulder, so it never has to stretch.
  const [from, to, now] = [STOOD, LOW, null].map((k) => skeleton(k ? lifter([[0, k], [1, k]], 0, both, true) : p).UR.o);
  const [a, b] = [STOOD.right.clone().sub(from), LOW.right.clone().sub(to)];
  const w = smooth(part(t, 0.3, 2.9));
  // It opens on the way down, closes round the handle, and is loose again once it lets go.
  p.arm.R.loose = t >= TAKES ? 0 : along([[0.3, 0.5], [1.2, 0.5], [2.2, 1], [2.95, 1], [TAKES, 0]], t)[0];
  if (w < 1) p.arm.R.hand = a.clone().normalize().lerp(b.clone().normalize(), w).normalize().multiplyScalar(lerp(a.length(), b.length(), w)).add(now);
  return p;
}
const lifting = (t: number) => lifter([[0.4, LOW], [2.7, BENT]], t, both, true);

// ---- the near knee: up in front, over the edge of the bench, then down onto it
const dirs = (from: Vector3, knee: Vector3, ankle: Vector3) => [...knee.clone().sub(from).normalize().toArray(), ...ankle.clone().sub(knee).normalize().toArray()];
const START = (() => { const F = skeleton(lifting(9)); return dirs(F.TL.o, F.SL.o, F.FL.o); })();
const END = dirs(at(pitched(HANG.hip, HANG.pelvis), 0.09, 0, 0), HANG.leg.L.knee!, HANG.leg.L.ankle);
const LEG: [number, number[]][] = [[0, START], [0.38, [-0.06, -0.62, 0.78, -0.1, -0.32, -0.95]], [0.68, [0, -0.72, 0.69, -0.02, 0.04, -1]], [1, END]];
function lifted(hip: Vector3, u: number): Leg {
  const n = flow(LEG, u);
  const knee = at(pitched(hip, HANG.pelvis), 0.09, 0, 0).addScaledVector(V(n[0], n[1], n[2]).normalize(), LEN.thigh);
  const a = rad(135 * smooth(u / 0.85));
  return { knee, ankle: knee.clone().addScaledVector(V(n[3], n[4], n[5]).normalize(), LEN.shin), toe: V(0.2 * (1 - smooth(u * 2)), -Math.sin(a), Math.cos(a)).normalize(), sole: V(0, Math.cos(a), Math.sin(a)) };
}
const HALFWAY: Key = { ...KNELT, hip: V(-0.055, 0.885, -0.03), right: V(-0.265, 0.385, 0.42) };
/** The knee is up in front before the hips move over. */
const EARLY: Key = { ...BENT, hip: V(-0.17, 0.86, -0.08) };
const MOUNTED = 4.8;
function mounting(t: number): Pose {
  if (t >= MOUNTED) return rep(0);
  const [up, over] = [part(t, 0.3, 2.7), smooth(part(t, 2.7, 4.5))];
  const foot = RIGHT_FOOT.clone().lerp(HANG.leg.R.ankle, over).add(V(0, 0.035 * Math.sin(Math.PI * over), 0));
  return lifter([[0.3, BENT], [1.2, EARLY], [2.7, HALFWAY], [MOUNTED, KNELT]], t, (hip) => ({ L: up <= 0 ? planted(1, LEFT_FOOT) : lifted(hip, up), R: planted(-1, foot) }), true);
}

const pull = (t: number) => along([[0.5, 0], [2, 1]], t)[0];
const lower = (t: number) => along([[0.4, 1], [2.6, 0]], t)[0];
/** The chest turned away from the floor, with the whole arm going up with the shoulder. */
function twisted(d: number, twist: number): Pose {
  const p = row.pose(d);
  if (twist) {
    const shoulder = (q: Pose) => skeleton(q).UR.o;
    const was = shoulder(p);
    p.twist = twist;
    const by = shoulder(p).sub(was);
    p.arm.R.hand.add(by);
    p.arm.R.elbow!.add(by);
  }
  return withBell(p);
}
const heaving = (t: number) => { const [d, twist] = along([[0.2, 0, 0], [1.4, 0.85, 38], [2, 0.85, 38], [3.3, 0, 0], [3.6, 0, 0], [4.9, 1, 0], [5.3, 1, 0], [7.5, 0, 0]], t); return twisted(d, twist); };
const OFF = 3.2;
const SET_DOWN = 5.1;
/** Knee off, then down to the floor with the free hand still on the bench. */
const leaving = (t: number) => (t < OFF ? mounting(MOUNTED - t * ((MOUNTED - 0.3) / OFF)) : t < SET_DOWN ? lifting(2.7 - (t - OFF) * 1.22) : reaching(TAKES + 0.15 - (t - SET_DOWN) * 1.3));
const LOWERED = 2.5;
/** Stops once the open hand is clear of the dumbbell on the floor. */
const CLEAR = 6.1;
const stuck = (t: number) => (t < LOWERED ? rep(along([[0, 0], [0.9, 0.55], [1.5, 0.5], [LOWERED - 0.1, 0], [LOWERED, 0]], t)[0]) : leaving(Math.min(CLEAR, (t - LOWERED) * 1.3)));

const once = repSeconds(row);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { az: 232, el: 18, dist: 3.9, at: [-0.08, 0.72, 0.1] };
/** From in front and to the side, where the hand on the bench and the dumbbell both show. */
const BEFORE: View = { az: 318, el: 16, dist: 4.2, at: [-0.12, 0.78, 0.05] };
const CLOSER: View = { ...row.view };
const SIDE: View = { az: 270, el: 8, dist: 3.4, at: [0, 0.72, 0.14] };
const FRONT: View = { az: 336, el: 12, dist: 3.5, at: [-0.02, 0.68, 0.2] };
/** Along the back, from the hips to the base of the neck, on the side that is seen. */
const back = (F: Frames): Mark => ({ line: [at(F.P, 0, 0.0, -0.15), at(F.C, 0, 0.03, -0.14), at(F.C, 0, 0.26, -0.13)] });
const across = (F: Frames): Mark => ({ line: [at(F.C, 0.24, 0.2, -0.13), at(F.C, -0.24, 0.2, -0.13)] });

export const lesson: Lesson = {
  name: row.name,
  lift: {
    ...row,
    gear(m) { const g = row.gear(m); return { ...g, parts: { bench: g.parts.bench, 'right dumbbell': g.parts.dumbbell } }; },
  },
  rests: { bells: BELL_FLOOR },
  steps: [
    {
      title: 'Set up', text: 'Use a steady, flat bench. Stand beside it with a light dumbbell on the floor, outside your far foot.',
      seconds: 6.9, still: 3, view: BEFORE, pose: () => reaching(0),
      marks: (_rig, t) => (t > 0.6 ? [{ dot: ON_FLOOR.clone().add(V(0, 0.05, 0)), label: 'Outside your far foot', side: 1, dy: 34 }] : []),
    },
    {
      title: 'Pick it up', text: 'Bend your hips and knees, back flat. Put your near hand on the bench. Take the dumbbell in the other, thumb around.',
      seconds: 7.2, still: 4.4, view: BEFORE, then: { view: { ...BEFORE, dist: 3.1, at: [-0.12, 0.48, 0.1] }, from: 1.6 }, pose: (t) => reaching(t - 0.4),
      marks: (_rig, t) => (t > 3.8 ? [{ dot: PLANTED.clone().add(V(0, 0.03, 0.03)), label: 'Near hand', side: -1, dy: -64 }] : []),
    },
    {
      title: 'Lift the dumbbell', text: 'Push through your feet and lift with your legs. Stay bent over, back flat, palm facing in.',
      seconds: 5.2, still: 3.4, view: { ...BEFORE, az: 285, dist: 3.5, at: [-0.1, 0.6, 0.1] }, pose: lifting,
      marks: (rig, t) => (t > 0.3 && t < 2.6 ? [{ arrow: [outer(rig.F.P.o, rig.F.P.o.x - 0.2), outer(rig.F.P.o, rig.F.P.o.x - 0.2).add(V(0, 0.17, 0))] }] : t > 2.9 ? [back(rig.F)] : []),
    },
    {
      title: 'Knee on the bench', text: 'Bring your near knee onto the bench, under your hip. Set your other foot flat, out to the side.',
      seconds: 6.4, still: 5.6, view: { ...ANGLE, az: 206, el: 24 }, pose: mounting,
      marks: (rig, t) => (t > 4.8 ? [{ dot: rig.F.SL.o.clone().add(V(0, 0.03, -0.03)), label: 'Under your hip', side: 1, dy: -50 }, { dot: rig.F.FR.o.clone(), label: 'Foot flat', side: -1, dy: 30 }] : []),
    },
    {
      title: 'Get set', text: 'Back flat and close to level, middle tight. Let the dumbbell hang under your shoulder, palm facing in, wrist straight.',
      seconds: 6.3, still: 5, view: SIDE, then: { view: { ...BEFORE, az: 322, el: 12, dist: 3.5, at: [-0.02, 0.68, 0.2] }, from: 2.7 }, pose: (t) => ({ ...rep(0), brace: smooth((t - 0.6) / 1) }),
      marks: (rig, t) => (t > 0.6 ? [{ line: [rig.F.UR.o.clone(), rig.F.WR.o.clone()], dash: true }, ...(t < 2.9 ? [back(rig.F)] : t > 3.6 ? [{ line: [rig.F.UL.o.clone(), rig.F.WL.o.clone()], dash: true }, { dot: PLANTED.clone().add(V(0, 0.03, 0.03)), label: 'Hand under shoulder', side: -1 as const, dy: 74 }] : [])] : []),
    },
    {
      title: 'Pull', text: 'Breathe out. Drive your elbow up and back, close to your ribs. Keep your back still.',
      seconds: 5, still: 1.5, view: CLOSER, pose: (t) => rep(pull(t)), caption: (t) => (t > 2.1 ? PAUSED : ''),
      marks: (rig, t) => (t > 0.3 && t < 1.9 ? [{ arrow: [rig.F.AR.o.clone(), rig.F.AR.o.clone().add(V(-0.02, 0.13, -0.11))] }] : []),
    },
    {
      title: 'Check the top', text: 'Stop when your elbow is about level with your back. The dumbbell is near your waist, not your chest.',
      seconds: 6, still: 3, view: SIDE, pose: () => rep(1), caption: () => PAUSED,
      marks: (rig, t) => (t > 0.5 ? [{ dot: rig.F.AR.o.clone(), label: 'Elbow', side: -1, dy: -44 }, { dot: rig.F.WR.o.clone(), label: 'Near your waist', side: -1, dy: 50 }] : []),
    },
    {
      title: 'Lower', text: 'Breathe in. Take about two seconds, until your arm is straight. Don’t let it drop.',
      seconds: 5, still: 3, view: CLOSER, pose: (t) => rep(lower(t)),
      marks: (rig, t) => (t > 2.7 ? [{ dot: rig.F.AR.o.clone(), label: 'Arm straight', side: -1, dy: -30 }] : []),
    },
    {
      title: 'Twisting', text: 'Don’t twist your body to heave the weight up. Keep your chest facing the floor. If you have to twist, go lighter.',
      seconds: 7.8, still: 1.9, view: FRONT, pose: heaving,
      badge: (t) => (t > 0.3 && t < 3.1 ? 'Mistake' : t > 3.5 ? 'Correct' : null),
      marks: (rig) => [across(rig.F)],
    },
    {
      title: 'Get down', text: 'Arm long, back flat. Bring your foot in, then take your knee off the bench. Bend your legs to set the dumbbell down.',
      seconds: 7.8, still: 3.4, view: { ...ANGLE, az: 222 }, pose: leaving,
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Let your arm straighten slowly. Get down the same way, and use a lighter dumbbell next time.',
      seconds: 7.2, still: 1.2, view: ANGLE, then: { view: { ...ANGLE, dist: 2.7, at: [-0.28, 0.45, 0.02] }, from: 5 }, pose: stuck, badge: (t) => (t > 0.7 && t < 1.8 ? 'Stuck' : null),
    },
    {
      title: 'Your turn', text: 'Use slow, even reps. Set the dumbbell down before you switch sides. Stop if you feel pain.',
      seconds: once * 2 + 0.8, still: 1.6, view: CLOSER, pose: (t) => rep(t < once * 2 ? momentAt(row, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Set it down, then switch sides'; const p = row.phases[momentAt(row, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
