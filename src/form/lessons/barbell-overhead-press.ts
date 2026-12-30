import type { Vector3 } from 'three';
import { SIDES, V, at, chestOf, type Pose } from '../figure';
import { barbell, box, cyl, group, nearGlass, put } from '../gear';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, bodyOf, moving as move, outer, type Body, type Keys } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as press } from '../lifts/barbell-overhead-press';

// ---- the rack: hooks a little below the bar's place on the shoulders
const WALK = 0.32; // how far the lifter steps back
const DIP = 0.065; // how far the knees bend to get under it
const READY = press.pose(0);
const HOOK = READY.at!.bar.clone().add(V(0, -DIP, WALK));
const RACK_X = 0.565;
const racked = (p: Pose): Pose => { p.at!.rack = V(0, 0, 0); return p; };

/** The bar on the shoulders: `lifted` 0 on the hooks to 1 standing tall, then `back` 0 at the rack to 1 after two steps. */
function walking(lifted: number, back: number): Pose {
  const p = press.pose(0);
  const by = V(0, -DIP * (1 - lifted) - 0.03 * Math.sin(Math.PI * back), WALK * (1 - back));
  p.hip.add(by);
  p.at!.bar = p.at!.bar.clone().add(by);
  for (const [k] of SIDES) {
    p.arm[k].hand.add(by);
    // One foot, then the other.
    const u = smooth((back - (k === 'L' ? 0.02 : 0.52)) / 0.46);
    p.leg[k].ankle.add(V(0, 0.035 * Math.sin(Math.PI * u), WALK * (1 - u)));
  }
  return racked(p);
}
const takeOut = (t: number) => walking(smooth((t - 1) / 0.9), smooth((t - 2.3) / 2.2));

// ---- stepping in under the bar, and away from it
function moving(keys: Keys, t: number): Pose {
  const p = move(keys, t, READY);
  p.at = { bar: HOOK.clone(), free: V(0, 0, 0) };
  return racked(p);
}
const UNDER = bodyOf(walking(0, 0));
const NEAR = UNDER.feet[0];
const FAR = NEAR - 0.4;
const standing = (z: number): Body => { const b = bodyOf(READY); return { ...b, hip: [b.hip[0], b.hip[1] + z - b.feet[0]], neck: 0, hand: V(0.32, 0.79, z + 0.04), elbow: V(0.3, 0, -1), front: V(-0.1, 0, 1), back: V(1, 0, 0.2), girdle: V(0, 0, 0), feet: [z, z] }; };
const BEHIND = standing(FAR);
const REACHED: Body = { ...BEHIND, hand: V(0.285, HOOK.y, HOOK.z), elbow: V(0.6, -1, 0), front: V(0, 0.6, -0.6), back: V(0, 0.8, -0.6), girdle: V(0, 0, 0.02) };
const STEPPING: Body = { ...REACHED, hip: [UNDER.hip[0] + 0.012, UNDER.hip[1] - 0.17], elbow: V(0.45, -1, 0.1), front: V(0, 0.4, -0.9), back: V(0, 0.3, -1), girdle: V(0, 0, 0.012), feet: [NEAR, FAR] };
const ENTER: Keys = [[0.2, BEHIND], [1.3, REACHED], [2.3, STEPPING], [3.3, UNDER]];
const DONE = 3.2;
const putBack = (t: number) => (t < DONE ? walking(1 - smooth((t - 2.2) / 0.8), 1 - smooth(t / 2.15)) : moving(ENTER, 3.3 - (t - DONE)));

/** A rep that fails: partway, stuck, back to the shoulders, then to the hooks. */
const failing = (t: number) => (t < 2.6 ? racked(press.pose(along([[0.1, 0], [0.9, 0.36], [1.5, 0.36], [2.5, 0]], t)[0])) : walking(1 - smooth((t - 4.8) / 0.8), 1 - smooth((t - 2.6) / 2.15)));

/** Leaning back this many degrees through the chest, with the hips pushed forward. The bar goes with the shoulders. */
function leaning(d: number, much: number): Pose {
  const p = press.pose(d);
  if (!much) return p;
  const shoulders = () => at(chestOf(p.hip, p.pelvis, p.chest), 0, 0.245, 0);
  const was = shoulders();
  // The hips swing forward over the feet, the legs keeping their length.
  const foot = p.leg.L.ankle;
  const [y, z] = [p.hip.y - foot.y, p.hip.z - foot.z];
  const on = z + 0.055 * much;
  p.hip.set(0, foot.y + Math.sqrt(y * y + z * z - on * on), foot.z + on);
  p.pelvis -= 5 * much;
  p.chest -= 25 * much;
  p.head -= 12 * much;
  const by = shoulders().sub(was);
  p.at!.bar = p.at!.bar.clone().add(by);
  for (const [k] of SIDES) p.arm[k].hand.add(by);
  return p;
}
const back = (t: number) => { const [d, much] = along([[0, 0.25, 0], [1.3, 0.6, 1], [3, 0.6, 1], [4, 0.25, 0], [6.2, 1, 0], [7.2, 1, 0]], t); return { d, much }; };

/** Where the bar has just cleared the top of the head: one step ends here and the next goes on from it. */
const PAST = 0.62;
const up = (t: number) => PAST * along([[3.6, 0], [6.5, 1]], t)[0];
const finish = (t: number) => along([[0, PAST], [1.9, 1]], t)[0];
const lower = (t: number) => along([[0.5, 1], [2.9, 0]], t)[0];

const rep = repSeconds(press);
const MID = 0.025; // the middle of the foot
const SIDE: View = { az: 90, el: 3, dist: 4.5, at: [0, 1.13, 0] };
const RACKED: View = { az: 101, el: 5, dist: 4.1, at: [0, 0.95, 0.1] };
/** From the middle of the hips to the middle of the ribs, seen from the side. */
const stack = (rig: { F: { P: Parameters<typeof at>[0]; C: Parameters<typeof at>[0] } }): [Vector3, Vector3] => [at(rig.F.P, 0.19, 0.02, 0), at(rig.F.C, 0.19, 0.1, 0)];

export const lesson: Lesson = {
  name: press.name,
  lift: {
    ...press,
    gear(m) {
      const bar = barbell(m, []); // empty, as the lesson says to start
      const [left, right] = ([1, -1] as const).map((s) => group(
        box(0.06, 1.6, 0.06, m.frame, s * RACK_X, 0.8, HOOK.z + 0.045), box(0.06, 0.04, 0.9, m.frame, s * RACK_X, 0.02, HOOK.z - 0.1),
        box(0.05, 0.03, 0.09, m.steel, s * RACK_X, HOOK.y - 0.0295, HOOK.z), box(0.05, 0.055, 0.012, m.steel, s * RACK_X, HOOK.y - 0.005, HOOK.z - 0.04),
      ));
      const rack = group(left, right, put(cyl(0.025, RACK_X * 2, m.frame, 'x'), 0, 0.025, HOOK.z + 0.34));
      const see = nearGlass(left, right, 0.35);
      return {
        root: group(bar.root, rack), parts: { bar: bar.root, rack },
        move(p, _F, eye) { bar.root.position.copy(p.at!.bar); rack.visible = !!p.at!.rack; see(eye); },
      };
    },
  },
  rests: { hook: HOOK, uprights: 1 },
  steps: [
    {
      title: 'Set the hooks', text: 'Set hooks just below your shoulders. Check for room to step back and press overhead.',
      seconds: 5.4, still: 3, view: { ...RACKED, az: 116 }, pose: () => moving([[0, BEHIND], [1, BEHIND]], 0),
      marks: (rig) => [{ dot: V(RACK_X, HOOK.y, HOOK.z), label: 'Hooks', side: -1, dy: 52 }, { line: [V(0.2, rig.F.UL.o.y, FAR + 0.02), V(0.2, rig.F.UL.o.y, HOOK.z)], dash: true, label: 'Shoulder height' }],
    },
    {
      title: 'Get under the bar', text: 'Grip a little wider than your shoulders, thumbs around. Step in, with the bar on your front shoulders.',
      seconds: 6, still: 4.6, view: { ...RACKED, az: 74 }, then: { view: { az: 62, el: 6, dist: 2.1, at: [0, 1.25, 0.36] }, from: 3 }, pose: (t) => moving(ENTER, t),
      marks: (rig, t) => (t > 3.8 ? [{ dot: HOOK.clone().add(V(0.17, 0.01, 0)), label: 'On your shoulders', side: -1, dy: -78 }, { dot: rig.F.AL.o.clone(), label: 'Elbows slightly forward', side: -1, dy: 52 }] : []),
    },
    { title: 'Take it out', text: 'Breathe in and tighten up. Stand to clear both hooks, then take two small steps back.', seconds: 5.4, still: 3.2, view: RACKED, pose: takeOut },
    {
      title: 'Stand tall', text: 'Stand with your feet hip width apart. Take a fresh breath and tighten your middle. Squeeze your glutes, ribs over your hips.',
      seconds: 7, still: 4, view: { ...SIDE, at: [0, 0.95, 0], dist: 3.9 }, pose: (t) => ({ ...press.pose(0), brace: smooth((t - 0.8) / 1.4) }),
      marks(rig) { const [hips, ribs] = stack(rig); return [{ line: [hips, ribs] }, { dot: ribs, label: 'Ribs', side: 1, dy: -30 }, { dot: hips, label: 'Hips', side: 1, dy: 30 }, { line: [V(0.19, 1.3, MID), V(0.19, 0.004, MID)], dash: true }]; },
    },
    {
      title: 'Press', text: 'Keep your knees still. Move your head back a little. Press close past your face, then over your shoulders, breathing out.',
      seconds: 6.6, still: 5, view: SIDE, pose: (t) => press.pose(up(t)),
      marks: (_rig, t) => { const b = press.pose(up(t)).at!.bar; return [{ line: Array.from({ length: 17 }, (_, i) => press.pose(i / 16).at!.bar.clone()), dash: true }, ...(t > 0.3 && t < 6.2 ? [{ arrow: [b.clone(), b.clone().add(V(0, 0.16, 0))] as [Vector3, Vector3] }] : [])]; },
    },
    {
      title: 'Finish overhead', text: 'Bring your head forward again. Arms straight, bar over your shoulders and the middle of your feet.',
      seconds: 5.4, still: 4, view: SIDE, pose: (t) => press.pose(finish(t)),
      marks: (rig, t) => [{ line: [V(0, 2.02, MID), V(0, 0.004, MID)], dash: true }, ...(t > 1.8 ? [{ dot: press.pose(1).at!.bar.clone(), label: 'Bar', side: 1 as const, dy: 16 }, { dot: outer(rig.F.UL.o, 0.2), label: 'Shoulder', side: 1 as const, dy: 26 }, { dot: V(0, 0.004, MID), label: 'Mid-foot', side: 1 as const, dy: -6 }] : [])],
    },
    {
      title: 'Leaning back', text: 'Don’t lean back to finish a rep. It bends your lower back under the weight. If you have to, use less weight.',
      seconds: 7.2, still: 6, view: SIDE, pose: (t) => { const { d, much } = back(t); return leaning(d, much); },
      badge: (t) => (t > 1 && t < 3.3 ? 'Mistake' : t > 4.4 ? 'Correct' : null),
      marks(rig) { const [hips, ribs] = stack(rig); return [{ line: [hips, ribs] }, { dot: ribs }, { dot: hips }]; },
    },
    {
      title: 'Lower', text: 'Take two seconds to lower the bar to your shoulders. Move your head back as it passes.',
      seconds: 5.4, still: 1.8, view: SIDE, pose: (t) => press.pose(lower(t)),
      marks: () => [{ line: Array.from({ length: 17 }, (_, i) => press.pose(i / 16).at!.bar.clone()), dash: true }],
    },
    {
      title: 'Put it back', text: 'Walk in until the bar touches both uprights. Bend your knees to lower it. Check both hooks, then let go.',
      seconds: 6.4, still: 3.1, view: RACKED, then: { view: { ...RACKED, az: 132, el: 8 }, from: 1.7 }, pose: putBack,
      marks: (_rig, t) => (t > 2.9 && t < 4.1 ? [{ dot: V(RACK_X, HOOK.y, HOOK.z), label: 'On both hooks', side: 1, dy: -72 }, { dot: V(-RACK_X, HOOK.y, HOOK.z) }] : []),
    },
    {
      title: 'If you get stuck', text: 'If the bar stalls, lower it under control to your shoulders. Walk it onto both hooks. Use less weight next time.',
      seconds: 6.6, still: 1.2, view: { ...RACKED, az: 96, dist: 4.4, at: [0, 1, 0.1] }, pose: failing,
      badge: (t) => (t > 0.7 && t < 1.7 ? 'Stuck' : null),
      marks: (_rig, t) => (t > 5.5 ? [{ dot: V(RACK_X, HOOK.y, HOOK.z), label: 'On both hooks', side: -1, dy: -72 }] : []),
    },
    {
      title: 'Your turn', text: 'Start with an empty bar, or a lighter one. Stop if you feel pain.',
      seconds: rep + 0.7, still: 1.6, view: press.view, pose: (t) => press.pose(t < rep ? momentAt(press, t).depth : 0), caption: (t) => { if (t >= rep) return 'On your shoulders: breathe, then go again'; const p = press.phases[momentAt(press, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
