import { V, at, lerp, type Pose } from '../figure';
import { holding } from '../hinge';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, backLine, bodyOf, outer, roundedBack, type Body, type Keys } from '../lesson-kit';
import { RACKED, RACK_X, noRack, racked, thighRack } from '../lesson-rack';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as hinge } from '../lifts/barbell-romanian-deadlift';

const STANCE = { half: 0.115, turnOut: 8, grip: 0.235, headUp: 0.3 };
const TOP = hinge.pose(0);

// ---- the rack: hooks a little below the bar's place at the top, safety bars a little below its lowest point
const SAFETY = 0.36;
const { hook: HOOK, moving, standing, waiting, takeHold, takeOut, putBack, gear } = thighRack(STANCE, TOP, SAFETY);

// ---- the rep, and a rep that has to end on the safety bars
const rep01 = (d: number) => racked(hinge.pose(d));
/** Below the end of the rep: only the knees bend, and the bar goes on down in front of them. */
const below = (e: number) => holding({ ...STANCE, barZ: lerp(hinge.pose(1).at!.bar.z, 0.12, e), shin: lerp(-10.5, 8, e), thigh: lerp(34.5, 56, e), ahead: lerp(0.05, -0.03, e) });
const ENDS = (() => { let [a, b] = [0, 1]; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (below(m).at!.bar.y - 0.0145 > SAFETY) a = m; else b = m; } return a; })();
const CAUGHT = below(ENDS).at!.bar;
const ON = bodyOf(below(ENDS));
const AWAY = -0.24; // stepped back from the bar on the safety bars
const UPRIGHT = standing(AWAY);
const HANDS_OFF: Body = { ...ON, hip: [ON.hip[0], ON.hip[1] + 0.02], hand: ON.hand.clone().add(V(0.03, 0.09, -0.02)), back: V(0.4, 0, 1) };
const RISING: Body = { ...UPRIGHT, hip: [0.865, -0.27], lean: 36, neck: 18, feet: [AWAY, 0], hand: V(0.3, 0.68, 0.06), elbow: V(0.5, 0, -1), front: V(0, 0, 1), back: V(0.5, 0, 1) };
const LANDED = 4.1;
const LEAVE: Keys = [[LANDED + 0.3, ON], [LANDED + 0.8, HANDS_OFF], [LANDED + 2, RISING], [LANDED + 3.4, UPRIGHT]];
function failing(t: number): Pose {
  if (t >= LANDED) return moving(LEAVE, t, CAUGHT, t < LANDED + 0.3);
  if (t < 2.5) return rep01(along([[0.1, 1], [1, 0.8], [1.6, 0.8], [2.5, 1]], t)[0]);
  return racked(below(ENDS * smooth((t - 2.5) / 1.6)));
}

// ---- the two mistakes
/** The same bar with the knees bending on and on, 0 as it should be to 1 squatting. */
const squatting = (d: number, much: number) => holding({ ...STANCE, barZ: lerp(0.06, 0.034, d), shin: lerp(lerp(5.5, -10.5, d), 21, much), thigh: lerp(lerp(9, 34.5, d), 58, much), ahead: lerp(lerp(-0.125, 0.05, d ** 0.8), -0.03, much) });
const bending = (t: number) => { const [d, much] = along([[0.4, 0, 0], [2, 0.8, 1], [2.9, 0.8, 1], [4.5, 0, 0], [4.7, 0, 0], [6.6, 0.8, 0], [7.4, 0.8, 0]], t); return squatting(d, much); };
const curling = (t: number) => { const [d, bend] = along([[0, 0.35, 0], [1.6, 0.8, 50], [2.8, 0.8, 50], [4.2, 0, 0], [4.5, 0, 0], [6.4, 0.72, 0], [7.4, 0.72, 0]], t); return roundedBack(hinge.pose(d), bend); };

const down = (t: number) => along([[0.4, 0], [3.4, 1]], t)[0];
const up = (t: number) => along([[0.3, 1], [2.5, 0]], t)[0];
const rep = repSeconds(hinge);
const SIDE: View = { az: 90, el: 3, dist: 3.7, at: [0, 0.8, 0] };
/** Close on the gap between the bar and the near safety bar at the bottom of the rep. */
const GAP: View = { az: 58, el: 12, dist: 2.5, at: [0.2, 0.55, 0] };
const LOWEST = hinge.pose(1).at!.bar;

export const lesson: Lesson = {
  name: hinge.name,
  lift: {
    ...hinge,
    gear,
  },
  rests: { hook: HOOK, uprights: 1, safety: SAFETY },
  steps: [
    {
      title: 'Set the rack', text: 'Set both hooks at mid-thigh, and both safety bars just below your lowest point. Start with an empty bar.',
      seconds: 7, still: 3, view: RACKED, pose: waiting,
      marks: () => [{ dot: V(RACK_X, HOOK.y, HOOK.z), label: 'Hooks', side: -1, dy: -60 }, { dot: V(RACK_X, SAFETY, HOOK.z - 0.45), label: 'Safety bars', side: 1, dy: 50 }],
    },
    {
      title: 'Take hold', text: 'Stand close, feet hip width apart. Grip just outside your legs, palms facing you, thumbs around.',
      seconds: 5.8, still: 5, view: { ...RACKED, az: 70, el: 9 }, then: { view: { az: 28, el: 20, dist: 1.9, at: [0, 0.66, 0.36] }, from: 2.6 }, pose: takeHold,
      marks: (_rig, t) => (t > 3.8 ? [{ dot: V(0.3, HOOK.y + 0.014, HOOK.z), label: 'Outside your legs', side: 1, dy: -60 }, { dot: V(-0.3, HOOK.y + 0.014, HOOK.z) }] : []),
    },
    { title: 'Take it out', text: 'Tighten up. Stand tall to clear both hooks, then take two small steps back.', seconds: 5.2, still: 2.2, view: { ...RACKED, az: 101 }, pose: takeOut },
    {
      title: 'Stand tall', text: 'Bar against your thighs, arms straight, knees a little bent. Breathe in and tighten your middle.',
      seconds: 5.4, still: 4, view: { ...SIDE, az: 62, el: 6 }, pose: (t) => ({ ...noRack(hinge.pose(0)), brace: smooth((t - 1.2) / 1.4) }),
      marks: (rig, t) => (t > 0.8 ? [{ dot: V(0.08, TOP.at!.bar.y + 0.012, TOP.at!.bar.z), label: 'On your thighs', side: 1, dy: -40 }, { dot: outer(rig.F.SL.o, 0.16), label: 'Soft knees', side: 1, dy: 44 }] : []),
    },
    {
      title: 'Hips back', text: 'Push your hips straight back, as if closing a door with them. Keep the bar close to your legs.',
      seconds: 6.4, still: 2.2, view: SIDE, pose: (t) => hinge.pose(down(t)),
      marks: (rig, t) => [{ dot: hinge.pose(down(t)).at!.bar.clone() }, ...(t > 0.3 && t < 3.1 ? [{ arrow: [outer(rig.F.TL.o, 0.2), outer(rig.F.TL.o, 0.2).add(V(0, 0, -0.19))] } as Mark] : [])],
    },
    {
      title: 'Where to stop', text: 'Stop just below your knees, or sooner if your back starts to round. With the empty bar, check it stops above the safety bars.',
      seconds: 7.8, still: 7, view: { ...SIDE, dist: 2.7, at: [0, 0.64, -0.04] }, then: { view: GAP, from: 3.2 }, pose: () => racked(hinge.pose(1)),
      marks: (rig, t) => [backLine(rig.F), ...(t > 0.6 && t < 3.2 ? [{ dot: hinge.pose(1).at!.bar.clone().setX(0.24), label: 'Below your knees', side: 1, dy: 34 }, { dot: at(rig.F.TL, 0, 0.2, -0.075), label: 'Stretch here', side: -1, dy: 46 }] as Mark[] : []), ...(t > 4.2 ? [{ line: [V(RACK_X, SAFETY, LOWEST.z), V(RACK_X, LOWEST.y - 0.0145, LOWEST.z)] }, { dot: V(RACK_X, LOWEST.y - 0.0145, LOWEST.z) }, { dot: V(RACK_X, SAFETY, LOWEST.z), label: 'Small gap', side: 1, dy: 46 }] as Mark[] : [])],
    },
    {
      title: 'Bending your knees', text: 'Too much knee bend turns this into a squat. Keep a small bend and push your hips back.',
      seconds: 7.4, still: 6.8, view: { ...SIDE, dist: 3.8, at: [0, 0.82, -0.05] }, pose: bending,
      badge: (t) => (t > 0.3 && t < 2.9 ? 'Mistake' : t > 4.5 ? 'Correct' : null),
      marks: (rig) => [{ line: [rig.F.TL.o, rig.F.SL.o, rig.F.FL.o].map((o) => outer(o, 0.2)) }, { dot: outer(rig.F.SL.o, 0.2) }],
    },
    {
      title: 'Rounding your back', text: 'Keep your back flat. If it rounds, stand up. Next time go less far, or use less weight.',
      seconds: 7.4, still: 6.8, view: { ...SIDE, dist: 3.8, at: [0, 0.82, 0] }, pose: curling,
      badge: (t) => (t > 0.3 && t < 2.8 ? 'Mistake' : t > 4.2 ? 'Correct' : null), marks: (rig) => [backLine(rig.F)],
    },
    {
      title: 'Stand up', text: 'Push your hips forward until you stand tall. Breathe out near the top. Don’t lean back.',
      seconds: 5, still: 1.3, view: SIDE, pose: (t) => hinge.pose(up(t)),
      marks: (rig, t) => [{ dot: hinge.pose(up(t)).at!.bar.clone() }, ...(t > 0.2 && t < 2.2 ? [{ arrow: [outer(rig.F.TL.o, 0.2), outer(rig.F.TL.o, 0.2).add(V(0, 0, 0.19))] } as Mark] : [])],
    },
    {
      title: 'Put it back', text: 'Walk in until the bar touches both uprights. Bend your knees to lower it. Check both hooks, then let go.',
      seconds: 6.9, still: 3.2, view: { ...RACKED, az: 101 }, then: { view: { ...RACKED, az: 128, el: 10 }, from: 1.7 }, pose: putBack,
      marks: (_rig, t) => (t > 3 && t < 4.4 ? [{ dot: V(RACK_X, HOOK.y, HOOK.z), label: 'On both hooks', side: -1, dy: -60 }, { dot: V(-RACK_X, HOOK.y, HOOK.z) }] : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t stand up? This time, bend your knees to lower the bar onto both safety bars. Let go, then step back.',
      seconds: 7.6, still: 4.2, view: { ...RACKED, az: 74, el: 9, at: [0, 0.76, 0.02] }, pose: failing,
      badge: (t) => (t > 0.8 && t < 1.9 ? 'Stuck' : null),
      marks: (rig, t) => (t > 2.3 && t < 3.7 ? [{ line: [rig.F.TL.o, rig.F.SL.o, rig.F.FL.o].map((o) => outer(o, 0.2)) }, { dot: outer(rig.F.SL.o, 0.2), label: 'Bend your knees', side: 1, dy: -40 }] : t > 3.7 && t < 5.6 ? [{ dot: V(RACK_X, SAFETY, CAUGHT.z), label: 'On the safety bars', side: 1, dy: 44 }, { dot: V(-RACK_X, SAFETY, CAUGHT.z) }] : []),
    },
    {
      title: 'Your turn', text: 'Start with an empty bar and go slowly. Stop if you feel pain.',
      seconds: rep + 0.7, still: 2.4, view: { ...hinge.view, dist: hinge.view.dist * 1.08, at: [hinge.view.at[0], hinge.view.at[1] + 0.12, hinge.view.at[2]] }, pose: (t) => hinge.pose(t < rep ? momentAt(hinge, t).depth : 0),
      caption: (t) => { const p = hinge.phases[t < rep ? momentAt(hinge, t).phase : 0]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
