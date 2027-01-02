import { Matrix4, Quaternion, type Vector3 } from 'three';
import { LEN, V, at, pitched, rad, skeleton, toeDir, type Frames, type Leg, type Pose } from '../figure';
import { smooth, type Lesson, type Mark } from '../lesson';
import { BELL_FLOOR, along, flow } from '../lesson-kit';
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

const once = repSeconds(row);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { az: 232, el: 18, dist: 3.9, at: [-0.08, 0.72, 0.1] };
const CLOSER: View = { ...row.view };
const SIDE: View = { az: 270, el: 8, dist: 3.4, at: [0, 0.72, 0.14] };
const FRONT: View = { az: 336, el: 12, dist: 3.5, at: [-0.02, 0.68, 0.2] };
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
      title: 'Knee on the bench', text: 'Near knee on the bench, under your hip. Other foot flat, out to the side. Keep your back flat and close to level.',
      seconds: 8.3, still: 5.6, view: { ...ANGLE, az: 206, el: 24 }, pose: mounting,
      marks: (rig, t) => (t > 4.8 ? [{ dot: rig.F.SL.o.clone().add(V(0, 0.03, -0.03)), label: 'Under your hip', side: 1, dy: -50 }, { dot: rig.F.FR.o.clone(), label: 'Foot flat', side: -1, dy: 30 }] : []),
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
      title: 'Your turn', text: 'Set the dumbbell down before you switch sides. Stop if you feel pain.',
      seconds: once * 2 + 0.8, still: 1.6, view: CLOSER, pose: (t) => rep(t < once * 2 ? momentAt(row, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Set it down, then switch sides'; const p = row.phases[momentAt(row, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
