import { BALL, V, at, type Frames, type Leg, type Pose } from '../figure';
import { smooth, type Lesson, type Mark } from '../lesson';
import { BELL_FLOOR, along, backLine, outer, withBells } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { FOOT, lift as hinge, single, tipping } from '../lifts/dumbbell-single-leg-romanian-deadlift';

/** This far into the rep, with the hips turned open by this many degrees and the free leg this much higher. */
export const tipped = (d: number, open = 0) => withBells(single({ ...tipping(d), open, free: tipping(d).free + open * 0.35 }, d));

/** The free foot on its toes at this place, the heel up by this many degrees, or flat on the floor at 0. */
function onToes(x: number, z: number, heel: number): Leg {
  const a = (heel * Math.PI) / 180;
  const [toe, sole] = [V(0, -Math.sin(a), Math.cos(a)), V(0, Math.cos(a), Math.sin(a))];
  const ball = V(x, 0.08 + BALL[0], z + BALL[1]);
  return { ankle: ball.addScaledVector(sole, -BALL[0]).addScaledVector(toe, -BALL[1]), toe, sole, pole: V(-0.05, -0.15, 1), ...(heel ? { toes: V(0, 0, 1) } : {}) };
}
/** From the free leg of this pose (0) to a foot on the floor (1). */
function stepped(p: Pose, to: Leg, u: number): Pose {
  const was = p.leg.R;
  if (!u) return p;
  const hip = p.hip.clone().add(V(-0.09, 0, 0));
  const pole = was.knee!.clone().sub(hip.lerp(was.ankle, 0.5)).normalize();
  p.leg.R = { ankle: was.ankle.clone().lerp(to.ankle, u), pole: pole.lerp(to.pole!, u), toe: was.toe.clone().lerp(to.toe, u).normalize(), sole: (was.sole ?? V(0, 1, 0)).clone().lerp(to.sole!, u).normalize(), ...(u === 1 && to.toes ? { toes: to.toes } : {}) };
  return p;
}
const BESIDE = onToes(-0.1, 0, 0);
const BACK_TOES = onToes(-0.08, -0.34, 52);
/** The same hinge with the back toes resting on the floor. */
const kickstand = (d: number) => { const p = withBells(single({ ...tipping(d * 0.8), free: 10 }, d * 0.8)); p.leg.R = onToes(-0.08, -0.34, 52); return p; };

// ---- what each step plays
const balancing = (t: number) => stepped(tipped(0), BESIDE, 1 - smooth((t - 1.4) / 1.1));
const back = (t: number) => tipped(along([[0.5, 0], [3.4, 1]], t)[0]);
const up = (t: number) => tipped(along([[0.4, 1], [2.5, 0]], t)[0]);
const opening = (t: number) => { const [d, open] = along([[0.3, 0, 0], [2, 0.92, 38], [3, 0.92, 38], [4.4, 0, 0], [4.7, 0, 0], [6.9, 0.92, 0], [7.6, 0.92, 0]], t); return tipped(d, open); };
const easier = (t: number) => kickstand(along([[0.6, 0], [3, 1], [3.5, 1], [5.5, 0]], t)[0]);
/** A wobble partway down; the free foot comes down while the body still leans, and then both legs stand up. */
function wobbling(t: number): Pose {
  const [d, down] = along([[0, 0.45, 0], [0.3, 0.45, 0], [1, 0.52, 0], [2, 0.44, 1], [2.5, 0.44, 1], [4.2, 0, 1]], t);
  const p = stepped(tipped(d), BESIDE, down);
  if (t < 1.6) { const sway = 0.018 * Math.sin(t * 7) * smooth(t / 0.4) * smooth((1.6 - t) / 0.5); for (const v of [p.hip, ...Object.values(p.at!), p.arm.L.hand, p.arm.R.hand]) v.x += sway; for (const k of ['L', 'R'] as const) { p.arm[k].elbow?.add(V(sway, 0, 0)); const g = p.leg[k]; if (k === 'L' && g.knee) { g.pole = g.knee.clone().sub(p.hip.clone().add(V(0.09 - sway, 0, 0)).lerp(g.ankle, 0.5)); g.knee = undefined; } else if (k === 'R') { g.ankle.x += sway; if (g.knee) g.knee.x += sway; } } }
  return p;
}

const once = repSeconds(hinge);
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...hinge.view };
const SIDE: View = { az: 90, el: 4, dist: 3.9, at: [0, 0.8, -0.2] };
const BEHIND: View = { az: 196, el: 16, dist: 3.8, at: [0, 0.84, -0.1] };
/** Across the back of the hips, which should stay level. */
const hips = (F: Frames): Mark => ({ line: [at(F.P, 0.16, 0.02, -0.16), at(F.P, -0.16, 0.02, -0.16)] });
/** Big toe, little toe and heel, under the standing foot. */
const SOLE = [V(FOOT.x - 0.03, 0.006, 0.17), V(FOOT.x + 0.045, 0.006, 0.14), V(FOOT.x, 0.006, -0.05)];

export const lesson: Lesson = {
  name: hinge.name,
  lift: hinge,
  rests: { bells: BELL_FLOOR },
  steps: [
    {
      title: 'Find your balance', text: 'Hold light dumbbells, or none the first time. Stand on one foot, knee a little bent. Press big toe, little toe and heel into the floor.',
      seconds: 9.4, still: 4.8, view: ANGLE, then: { view: { az: 40, el: 30, dist: 1.5, at: [0, 0.16, 0.04] }, from: 2.6, until: 7 }, pose: balancing, caption: () => 'Look at a spot on the floor ahead',
      marks: (_rig, t) => (t > 3.5 && t < 7.2 ? [{ line: [...SOLE, SOLE[0]] }, { dot: SOLE[0] }, { dot: SOLE[1] }, { dot: SOLE[2], label: 'Three points', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Hips back', text: 'Breathe in and push your hips back. Body and free leg tip together. Stop before your back rounds or your hips turn open.',
      seconds: 7.6, still: 4.4, view: SIDE, pose: back, caption: (t) => (t > 3.7 ? PAUSED : ''),
      marks: (rig) => [backLine(rig.F), { line: [outer(rig.F.TR.o, -0.2), outer(rig.F.SR.o, -0.2), outer(rig.F.FR.o, -0.2)] }],
    },
    {
      title: 'Stand up', text: 'Breathe out. Push your standing foot into the floor and bring your hips forward. Keep the dumbbells close to your leg.',
      seconds: 6.8, still: 1.4, view: SIDE, pose: up,
      marks: (rig, t) => { const o = rig.F.P.o.clone().add(V(0.2, 0, 0.1)); return t > 0.3 && t < 2.4 ? [{ arrow: [o, o.clone().add(V(0, 0, 0.17))] }] : []; },
    },
    {
      title: 'Opening your hip', text: 'Don’t let your free hip turn up and open. Point those toes at the floor and lift that leg less.',
      seconds: 8, still: 2.5, view: BEHIND, pose: opening,
      badge: (t) => (t > 0.7 && t < 4.2 ? 'Mistake' : t > 4.6 ? 'Correct' : null),
      marks: (rig) => [hips(rig.F)],
    },
    {
      title: 'Make it easier', text: 'Rest the toes of your back foot lightly on the floor. Keep nearly all your weight on your front foot.',
      seconds: 7, still: 3.2, view: { ...SIDE, az: 74 }, pose: easier,
      marks: (_rig, t) => (t > 0.5 && t < 4 ? [{ dot: V(-0.08, 0.02, -0.34 + BALL[1]), label: 'Toes rest here', side: -1, dy: 50 }] : []),
    },
    {
      title: 'If you wobble', text: 'Put your free foot down right away. Then stand up on both legs and start the next rep from there.',
      seconds: 6.6, still: 2.3, view: ANGLE, pose: wobbling,
      marks: (rig, t) => (t > 1.9 ? [{ dot: rig.F.FR.o.clone(), label: 'Foot down', side: -1, dy: 50 }] : []),
    },
    {
      title: 'Your turn', text: 'Stand on both feet before you put the dumbbells down. Then switch legs. Stop if your back or the back of your thigh hurts.',
      seconds: once + 2.8, still: 3.4, view: ANGLE, pose: (t) => (t < once ? tipped(momentAt(hinge, t).depth) : stepped(tipped(0), BESIDE, smooth((t - once - 0.2) / 0.9))),
      caption: (t) => { if (t >= once) return 'Next: the same number on your other leg'; const p = hinge.phases[momentAt(hinge, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
