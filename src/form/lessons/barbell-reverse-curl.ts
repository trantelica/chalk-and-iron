import { SIDES, V, gripOf, skeleton, type Frames, type Pose } from '../figure';
import { shifted, type Lesson, type Mark } from '../lesson';
import { along, outer } from '../lesson-kit';
import { RACKED, RACK_X, thighRack } from '../lesson-rack';
import { momentAt, repSeconds, type View } from '../lift';
import { curled, lift as curl } from '../lifts/barbell-reverse-curl';
import { standing } from '../stand';

/** The rack's lifter has their ankles here; the demo's stand this far behind. */
const ON_FEET = V(0, 0, 0.03);
const rep = (d: number): Pose => shifted(curl.pose(d), ON_FEET);
const START = rep(0);
const STANCE = { half: 0.13, turnOut: 12, grip: START.arm.L.hand.x, headUp: 0.3 };

// ---- the rack: hooks a little below the bar's place standing tall. Nothing is lowered below them, so it needs no safety bars
const { hook: HOOK, waiting, takeHold, gear } = thighRack(STANCE, START);

/** The front of the near thigh at the height of the hooks, before walking in. */
const THIGH = (() => { const F = skeleton(waiting()); const u = (F.TL.o.y - HOOK.y) / (F.TL.o.y - F.SL.o.y); return F.TL.o.clone().lerp(F.SL.o, u).add(V(0.02, 0, 0.07)); })();

// ---- what each step plays
const up = (t: number) => rep(along([[0.5, 0], [2.1, 1]], t)[0]);
const down = (t: number) => rep(along([[0.1, 1], [2.5, 0]], t)[0]);
/** The weight pulls the knuckles down; then a clean rep. */
function bending(t: number): Pose {
  const [d] = along([[0.3, 0], [1.9, 0.72], [2.6, 0.72], [4, 0], [4.3, 0], [5.7, 1], [6.1, 1], [8.3, 0]], t);
  const [drop] = along([[0.4, 0], [1.7, 48], [2.6, 48], [3.7, 0]], t);
  return bent(d, drop);
}
/** A moment of the rep with the knuckles dropped by this many degrees. */
export function bent(d: number, drop: number): Pose {
  const { arm, bar } = curled(d, drop);
  return shifted(standing(arm, { bar }), ON_FEET);
}

const once = repSeconds(curl);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...curl.view };
const SIDE: View = { az: 62, el: 9, dist: 2.6, at: [0, 1.1, 0.16] };
const ARMS: View = { az: 76, el: 5, dist: 3.3, at: [0, 1.06, 0.06] };
const upper = (F: Frames): Mark => ({ line: [outer(F.UL.o, F.UL.o.x + 0.06), outer(F.AL.o, F.AL.o.x + 0.06)] });
/** The way the hand goes as the elbow bends. */
const tangent = (F: Frames) => { const r = F.WL.o.clone().sub(F.AL.o); return V(0, r.z, -r.y).normalize(); };
/** Along the forearm and on over the knuckles, beside the near arm. */
const wrist = (F: Frames, p: Pose): Mark[] => { const x = p.arm.L.hand.x + 0.06; const [e, h, g] = [F.AL.o, F.WL.o, gripOf(p.arm.L)]; const on = (p.arm.L.knuckles ?? h.clone().sub(e).normalize()).clone(); return [{ line: [outer(e, x), outer(p.arm.L.knuckles ? h : e.clone().lerp(h, 0.78), x), outer(g.clone().addScaledVector(on, 0.06), x)] }]; };

export const lesson: Lesson = {
  name: curl.name,
  lift: { ...curl, gear },
  rests: { hook: HOOK, uprights: 1 },
  steps: [
    {
      title: 'Set the rack', text: 'Set both hooks level at mid-thigh and lock them. You start and finish here, not on the floor.',
      seconds: 6.6, still: 3, view: RACKED, pose: waiting,
      marks: () => [{ dot: V(RACK_X, HOOK.y, HOOK.z), label: 'Both hooks locked', side: -1, dy: -70 }, { dot: V(-RACK_X, HOOK.y, HOOK.z) }, { line: [V(RACK_X, HOOK.y, HOOK.z - 0.06), THIGH], dash: true }, { dot: THIGH, label: 'Mid-thigh', side: 1, dy: 60 }],
    },
    {
      title: 'Take hold', text: 'Stand close, feet hip width apart. Grip about shoulder width, palms down, thumbs around. Stop if your wrists or elbows hurt.',
      seconds: 6.8, still: 5, view: { ...RACKED, az: 70, el: 9 }, then: { view: { az: 28, el: 20, dist: 1.9, at: [0, 0.68, 0.36] }, from: 2.6 }, pose: takeHold,
      marks: (rig, t) => (t > 3.8 ? SIDES.map(([k]): Mark => ({ dot: rig.hands[k].root.position.clone().add(V(0, 0.01, 0.02)), ...(k === 'L' ? { label: 'Palms down', side: 1, dy: -60 } : {}) })) : []),
    },
    {
      title: 'Curl', text: 'Elbows by your sides, backs of your hands leading. Breathe out and curl. Stop before your elbows lift forward.',
      seconds: 6.4, still: 3.8, view: ANGLE, then: { view: ARMS, from: 2 }, pose: up, caption: (t) => (t > 2.3 ? PAUSED : ''),
      marks: (rig, t) => [upper(rig.F), ...(t > 0.5 && t < 2 ? [{ arrow: [rig.F.WL.o.clone(), rig.F.WL.o.clone().add(tangent(rig.F).multiplyScalar(0.17))] } as Mark] : t > 2.9 ? [{ dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.06), label: 'Elbows stay down', side: -1, dy: 90 } as Mark] : [])],
    },
    {
      title: 'Lower', text: 'Breathe in. Take two seconds to lower the bar, until your arms are almost straight. Don’t let it drop.',
      seconds: 6, still: 3.6, view: ARMS, pose: down,
      marks: (rig, t) => [upper(rig.F), ...(t > 3 ? [{ dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.06), label: 'Almost straight', side: 1, dy: 70 } as Mark] : [])],
    },
    {
      title: 'Bending your wrists', text: 'Don’t let your wrists bend. Keep your knuckles in line with your forearms. If you can’t, use less weight.',
      seconds: 8.5, still: 2.2, view: SIDE, pose: bending,
      badge: (t) => (t < 3.8 ? 'Mistake' : t > 4.1 ? 'Correct' : null),
      marks: (rig, t) => wrist(rig.F, bending(t)),
    },
    {
      title: 'Your turn', text: 'Follow along at this pace. Stop if you feel pain.',
      seconds: once * 2 + 2.6, still: 1.8, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(curl, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? Put the bar back'; const p = curl.phases[momentAt(curl, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
