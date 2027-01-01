import { SIDES, V, at, chestOf, skeleton, type Frames, type Pose } from '../figure';
import { shifted, smooth, type Lesson, type Mark } from '../lesson';
import { along, bodyOf, leanedBack, moving, outer, type Body } from '../lesson-kit';
import { RACKED, RACK_X, noRack, thighRack } from '../lesson-rack';
import { momentAt, repSeconds, type View } from '../lift';
import { curled, lift as curl } from '../lifts/barbell-curl';

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** The rack's lifter has their ankles here; the demo's stand this far behind. */
const ON_FEET = V(0, 0, 0.03);
const rep = (d: number): Pose => shifted(curl.pose(d), ON_FEET);
const START = rep(0);
const STANCE = { half: 0.13, turnOut: 12, grip: START.arm.L.hand.x, headUp: 0.3 };

// ---- the rack: hooks a little below the bar's place standing tall. Nothing is lowered below them, so it needs no safety bars
const { hook: HOOK, walking, waiting, takeHold, takeOut, putBack, gear } = thighRack(STANCE, START, undefined, true);
const AWAY = noRack(walking(1, 1));
const THUMBS = V(1, 0, 0);
const [CARRIED, READY]: Body[] = [{ ...bodyOf(AWAY), thumb: THUMBS }, { ...bodyOf(START), thumb: THUMBS }];
/** From carrying the bar away from the rack (0) to the start of the rep (1). */
function toStart(u: number): Pose {
  if (u >= 1) return rep(0);
  const p = moving([[0, CARRIED], [1, READY]], u, START);
  p.at = { bar: p.arm.L.hand.clone().setX(0) };
  return p;
}

/** The front of the near thigh at the height of the hooks, before walking in. */
const THIGH = (() => { const F = skeleton(waiting()); const u = (F.TL.o.y - HOOK.y) / (F.TL.o.y - F.SL.o.y); return F.TL.o.clone().lerp(F.SL.o, u).add(V(0.02, 0, 0.07)); })();

// ---- what each step plays
const up = (t: number) => rep(along([[0.5, 0], [2.1, 1]], t)[0]);
const down = (t: number) => rep(along([[0.1, 1], [2.5, 0]], t)[0]);
/** The same bar with the body leaning back to heave it up. */
function heaved(d: number, much: number): Pose {
  if (!much) return rep(d);
  const p = leanedBack(curl.pose(d), much);
  const { arm, bar } = curled(chestOf(p.hip, p.pelvis, p.chest), d);
  p.arm = arm;
  p.at!.bar = bar;
  return shifted(p, ON_FEET);
}
const leaning = (t: number) => heaved(...(along([[0.3, 0, 0], [1.7, 0.72, 1], [2.5, 0.72, 1], [4, 0, 0], [4.3, 0, 0], [5.7, 1, 0], [6.1, 1, 0], [8.2, 0, 0]], t) as [number, number]));
const stuck = (t: number) => rep(along([[0.2, 0], [1.3, 0.5], [2, 0.44], [4, 0]], t)[0]);
const WALKS = 0.6;
const toRack = (t: number) => (t < WALKS ? toStart(1 - t / WALKS) : putBack(t - WALKS));

const once = repSeconds(curl);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...curl.view };
const SIDE: View = { az: 90, el: 4, dist: 3.9, at: [0, 0.98, 0.05] };
const ARMS: View = { az: 76, el: 5, dist: 3.3, at: [0, 1.06, 0.06] };
/** Both hooks from behind the lifter. */
const HOOKS: View = { ...RACKED, az: 128, el: 10 };
const upper = (F: Frames): Mark => ({ line: [outer(F.UL.o, F.UL.o.x + 0.06), outer(F.AL.o, F.AL.o.x + 0.06)] });
/** The way the hand goes as the elbow bends. */
const tangent = (F: Frames) => { const r = F.WL.o.clone().sub(F.AL.o); return V(0, r.z, -r.y).normalize(); };
const trunk = (F: Frames): Mark => ({ line: [at(F.P, 0.19, 0, 0), at(F.C, 0.19, 0, 0), at(F.C, 0.19, 0.27, 0)] });

export const lesson: Lesson = {
  name: curl.name,
  lift: { ...curl, gear },
  rests: { hook: HOOK, uprights: 1 },
  steps: [
    {
      title: 'Set the rack', text: 'Set both hooks level at mid-thigh and lock them. Use a light bar that fits across both hooks.',
      seconds: 6.6, still: 3, view: RACKED, pose: waiting,
      marks: () => [{ dot: V(RACK_X, HOOK.y, HOOK.z), label: 'Both hooks', side: -1, dy: -70 }, { dot: V(-RACK_X, HOOK.y, HOOK.z) }, { line: [V(RACK_X, HOOK.y, HOOK.z - 0.06), THIGH], dash: true }, { dot: THIGH, label: 'Mid-thigh', side: 1, dy: 60 }],
    },
    {
      title: 'Take hold', text: 'Stand close, feet hip width apart. Grip about shoulder width, palms up, thumbs around. Stop if your wrists or elbows hurt.',
      seconds: 6.8, still: 5, view: { ...RACKED, az: 70, el: 9 }, then: { view: { az: 28, el: 20, dist: 1.9, at: [0, 0.68, 0.36] }, from: 2.6 }, pose: takeHold,
      marks: (rig, t) => (t > 3.8 ? SIDES.map(([k]): Mark => ({ dot: rig.hands[k].root.position.clone().add(V(0, 0.01, 0.02)), ...(k === 'L' ? { label: 'Palms up', side: 1, dy: -60 } : {}) })) : []),
    },
    {
      title: 'Take it out', text: 'Tighten your middle. Stand tall to clear both hooks, then take two small steps back.', seconds: 5.2, still: 2.2, view: HOOKS, pose: takeOut,
      marks: (_rig, t) => (t > 1.6 && t < 2.9 ? [{ dot: V(RACK_X, HOOK.y, HOOK.z), label: 'Clear of both', side: -1, dy: 60 }, { dot: V(-RACK_X, HOOK.y, HOOK.z) }] : []),
    },
    {
      title: 'Get set', text: 'Stand tall, knees soft, middle tight and still. Hold the bar in front of your thighs, elbows by your sides.',
      seconds: 6.4, still: 4, view: ANGLE, pose: (t) => ({ ...toStart(part(t, 0.3, 1.5)), brace: smooth((t - 1.6) / 1.2) }),
      marks: (rig, t) => (t > 1.6 ? [upper(rig.F), { dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.06), label: 'By your sides', side: 1, dy: -40 }] : []),
    },
    {
      title: 'Curl', text: 'Breathe out. Curl the bar up with straight wrists. Stop before your elbows start lifting forward.',
      seconds: 5.6, still: 3.8, view: ANGLE, then: { view: ARMS, from: 2 }, pose: up, caption: (t) => (t > 2.3 ? PAUSED : ''),
      marks: (rig, t) => [upper(rig.F), ...(t > 0.5 && t < 2 ? [{ arrow: [rig.F.WL.o.clone(), rig.F.WL.o.clone().add(tangent(rig.F).multiplyScalar(0.17))] } as Mark] : t > 2.9 ? [{ dot: at(rig.F.UL, 0.02, 0.16, 0.05), label: 'Biceps', side: -1, dy: 70 } as Mark] : [])],
    },
    {
      title: 'Lower', text: 'Breathe in. Take two seconds to lower the bar, until your arms are almost straight. Don’t let it drop.',
      seconds: 6, still: 3.6, view: ARMS, pose: down,
      marks: (rig, t) => [upper(rig.F), ...(t > 3 ? [{ dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.06), label: 'Almost straight', side: 1, dy: 70 } as Mark] : [])],
    },
    {
      title: 'Leaning back', text: 'Don’t lean back or swing to lift the bar. Keep your body still. If you can’t, use less weight.',
      seconds: 8.4, still: 2.1, view: SIDE, pose: leaning,
      badge: (t) => (t > 0.5 && t < 3.6 ? 'Mistake' : t > 4.2 ? 'Correct' : null),
      marks: (rig) => [trunk(rig.F), { line: [V(0.19, 0.91, START.hip.z), V(0.19, 1.5, START.hip.z)], dash: true }],
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Lower the bar slowly. Put it back, or bend your hips and knees to set it on the floor.',
      seconds: 6.8, still: 1.7, view: ANGLE, pose: stuck, badge: (t) => (t > 1 && t < 2.4 ? 'Stuck' : null),
    },
    {
      title: 'Put it back', text: 'Walk in until the bar touches both uprights. Bend your knees to lower it. Check both hooks, then let go.',
      seconds: 7.9, still: 3.8, view: { ...RACKED, az: 101 }, then: { view: HOOKS, from: 2.3 }, pose: toRack,
      marks: (_rig, t) => (t > 3.6 && t < 5.9 ? [{ dot: V(RACK_X, HOOK.y, HOOK.z), label: 'On both hooks', side: -1, dy: -60 }, { dot: V(-RACK_X, HOOK.y, HOOK.z) }] : []),
    },
    {
      title: 'Your turn', text: 'Two slow, even reps. Keep your body still.',
      seconds: once * 2 + 2.6, still: 1.8, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(curl, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? Put the bar back'; const p = curl.phases[momentAt(curl, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
