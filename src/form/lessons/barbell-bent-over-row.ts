import { V, at, both, lerp, type Pose } from '../figure';
import { hang, holding, shoulderOver, type Hold } from '../hinge';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, backLine, bodyOf, once, outer, roundedBack, type Body, type Keys } from '../lesson-kit';
import { RACKED, RACK_X, noRack, racked, thighRack } from '../lesson-rack';
import { momentAt, repSeconds, type View } from '../lift';
import { HOLD, lift as row, rowing } from '../lifts/barbell-bent-over-row';

const STANCE = { half: HOLD.half, turnOut: HOLD.turnOut, grip: HOLD.grip, headUp: HOLD.headUp };
const TALL: Hold = { ...HOLD, barZ: 0.06, shin: 5.5, thigh: 9, ahead: -0.125 };
const mixed = (a: Hold, b: Hold, u: number): Hold => ({ ...a, barZ: lerp(a.barZ, b.barZ, u), shin: lerp(a.shin, b.shin, u), thigh: lerp(a.thigh, b.thigh, u), ahead: lerp(a.ahead, b.ahead, u) });
/** The bar hanging from this stance: `loose` 0 as it is carried standing, to 1 with the shoulder blades let go, as the row starts. */
function hanging(o: Hold, loose: number): Pose {
  const p = holding(o);
  const girdle: [number, number, number] = [lerp(0, 0.012, loose), lerp(-0.012, 0.01, loose), lerp(0.004, 0.03, loose)];
  const z = p.at!.bar.z;
  const bar = V(0, hang(shoulderOver(p.hip, p.pelvis, girdle), o.grip, z, lerp(0.9995, 0.992, loose)), z);
  return { ...p, at: { ...p.at, bar }, arm: both((s) => ({ hand: bar.clone().add(V(s * o.grip, 0, 0)), pole: V(s * lerp(0.6, 0.75, loose), lerp(0, 0.2, loose), lerp(-1, -0.9, loose)), girdle, front: V(0, 0, 1), over: V(0, 0, 1) })) };
}
/** From standing tall with the bar (0) to the row's own slope (1). */
const folding = (u: number) => hanging(mixed(TALL, HOLD, u), u);
const START = rowing(0);
const TOP = folding(0);

// ---- the rack: hooks a little below the bar's place standing tall, safety bars a little below where it hangs
const SAFETY = START.at!.bar.y - 0.0145 - 0.05;
const { hook: HOOK, moving, standing, waiting, takeHold, takeOut, putBack, gear } = thighRack(STANCE, TOP, SAFETY);

// ---- a set that has to end on the safety bars
/** Only the knees bend, and the bar goes on down in front of them. */
const SAT: Hold = { ...HOLD, barZ: 0.14, shin: 14, thigh: 66, ahead: -0.04 };
const below = (e: number) => hanging(mixed(HOLD, SAT, e), 1);
const ENDS = (() => { let [a, b] = [0, 1]; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (below(m).at!.bar.y - 0.0145 > SAFETY) a = m; else b = m; } return a; })();
const CAUGHT = below(ENDS).at!.bar;
const ON = bodyOf(below(ENDS));
const AWAY = -0.26;
const UPRIGHT = standing(AWAY);
const HANDS_OFF: Body = { ...ON, hip: [ON.hip[0], ON.hip[1] + 0.01], hand: ON.hand.clone().add(V(0.03, 0.09, -0.02)), back: V(0.4, 0, 1) };
const RISING: Body = { ...UPRIGHT, hip: [0.865, -0.28], lean: 36, neck: 18, feet: [AWAY, 0], hand: V(0.32, 0.68, 0.04), elbow: V(0.5, 0, -1), front: V(0, 0, 1), back: V(0.5, 0, 1) };
const LANDED = 4;
const LEAVE: Keys = [[LANDED + 0.3, ON], [LANDED + 0.8, HANDS_OFF], [LANDED + 2, RISING], [LANDED + 3.4, UPRIGHT]];
function failing(t: number): Pose {
  if (t >= LANDED) return moving(LEAVE, t, CAUGHT, t < LANDED + 0.3);
  if (t < 2.5) return racked(rowing(along([[0.1, 0], [1, 0.4], [1.6, 0.4], [2.5, 0]], t)[0]));
  return racked(below(ENDS * smooth((t - 2.5) / 1.5)));
}

// ---- the two mistakes
/** The back swings up with every pull. */
const HEAVED: Hold = { ...HOLD, thigh: 22, shin: 4, ahead: -0.06 };
const heaving = (t: number) => { const [d, much] = along([[0.4, 0, 0], [1.6, 0.9, 1], [2.6, 0.9, 1], [3.8, 0, 0], [4.2, 0, 0], [5.4, 1, 0], [5.9, 1, 0], [7.5, 0, 0]], t); return rowing(d, mixed(HOLD, HEAVED, much)); };
/** Bent over a little less than the row itself: what someone whose back rounds should do. */
const LESS = 0.82;
const curling = (t: number) => { const [u, bend] = along([[0.2, 1, 0], [1.4, 1, 46], [2.6, 1, 46], [4, LESS, 0]], t); return roundedBack(rowing(0, mixed(TALL, HOLD, u)), bend); };

const pulling = (t: number) => along([[0.6, 0], [2.1, 1]], t)[0];
const lowering = (t: number) => along([[0.5, 1], [2.7, 0]], t)[0];
const rep = repSeconds(row);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const SIDE: View = { az: 90, el: 3, dist: 3.5, at: [0, 0.76, 0] };
/** Room above the head of someone standing up. */
const TALL_SIDE: View = { ...SIDE, dist: 4, at: [0, 0.86, 0] };
const HANGS = START.at!.bar;
/** From a little behind, so that no upright stands in front of the face. */
const GAP: View = { az: 112, el: 9, dist: 2.9, at: [0.1, 0.62, 0] };
const ANGLE: View = { ...row.view, az: 60, dist: 3.5 };
/** Along the outside of the bar, where a person sees it. */
const ribs = (p: Pose) => p.at!['bottom of the ribs'].clone();

export const lesson: Lesson = {
  name: row.name,
  lift: { ...row, gear },
  rests: { hook: HOOK, uprights: 1, safety: SAFETY },
  steps: [
    {
      title: 'Set the rack', text: 'Lock both hooks at mid-thigh and both safety bars just below where the bar hangs. Start with a light bar.',
      seconds: 7.2, still: 3, view: RACKED, pose: waiting,
      marks: () => [{ dot: V(RACK_X, HOOK.y, HOOK.z), label: 'Lock both hooks', side: -1, dy: -60 }, { dot: V(-RACK_X, HOOK.y, HOOK.z) }, { dot: V(RACK_X, SAFETY, HOOK.z - 0.45), label: 'Lock both safety bars', side: 1, dy: 50 }, { dot: V(-RACK_X, SAFETY, HOOK.z - 0.45) }],
    },
    {
      title: 'Take hold', text: 'Stand close, feet hip width apart. Grip a little wider than your shoulders, palms facing you, thumbs around.',
      seconds: 5.6, still: 5, view: { ...RACKED, az: 70, el: 9 }, then: { view: { az: 28, el: 20, dist: 2.1, at: [0, 0.72, 0.36] }, from: 2.6 }, pose: takeHold,
      marks: (_rig, t) => (t > 3.8 ? [{ dot: V(0.35, HOOK.y + 0.014, HOOK.z), label: 'Wider than shoulders', side: -1, dy: -78 }, { dot: V(-0.35, HOOK.y + 0.014, HOOK.z) }, { dot: V(0.245, HOOK.y - 0.012, HOOK.z + 0.018), label: 'Thumbs around', side: 1, dy: 62 }] : []),
    },
    { title: 'Take it out', text: 'Tighten your middle. Stand tall to clear both hooks, then take two small steps back.', seconds: 5.2, still: 2.2, view: { ...RACKED, az: 101 }, pose: takeOut },
    {
      title: 'Bend over', text: 'Bend your knees and push your hips back, arms long. Lower the bar to touch both safety bars, then lift it just clear.',
      seconds: 9, still: 8.6, view: TALL_SIDE, then: { view: GAP, from: 3.3 }, pose: (t) => racked(t < 3.2 ? folding(along([[0.4, 0], [2.8, 1]], t)[0]) : below(ENDS * along([[4.1, 0], [5.2, 1], [5.9, 1], [7, 0]], t)[0])),
      marks: (rig, t) => [backLine(rig.F), ...(t > 0.3 && t < 2.7 ? [{ arrow: [outer(rig.F.TL.o, 0.2), outer(rig.F.TL.o, 0.2).add(V(0, 0, -0.19))] } as Mark] : t > 2.7 && t < 3.6 ? [{ dot: at(rig.F.C, 0, 0.12, -0.145).setX(0.02), label: 'Flat back', side: 1, dy: -48 } as Mark] : t > 5.1 && t < 6.1 ? [{ dot: V(RACK_X, SAFETY, CAUGHT.z), label: 'Touch both', side: 1, dy: 46 }, { dot: V(-RACK_X, SAFETY, CAUGHT.z) }] as Mark[] : t > 7 ? [{ line: [V(RACK_X, SAFETY, HANGS.z), V(RACK_X, HANGS.y - 0.0145, HANGS.z)] }, { dot: V(RACK_X, HANGS.y - 0.0145, HANGS.z) }, { dot: V(RACK_X, SAFETY, HANGS.z), label: 'Small gap', side: 1, dy: 46 }] as Mark[] : [])],
    },
    {
      title: 'Pull', text: 'Breathe out and drive your elbows up and back. The bar meets your stomach just below your ribs.',
      seconds: 5.6, still: 3.4, view: ANGLE, then: { view: { ...SIDE, dist: 2.6, at: [0, 0.86, 0.1] }, from: 2.4 }, pose: (t) => ({ ...rowing(pulling(t)), brace: smooth(t / 0.6) }), caption: (t) => (t > 3 ? PAUSED : ''),
      marks: (rig, t) => (t > 0.5 && t < 2.2 ? [{ arrow: [outer(rig.F.AL.o, rig.F.AL.o.x + 0.04), outer(rig.F.AL.o, rig.F.AL.o.x + 0.04).add(V(0, 0.16, -0.05))] }] : t > 3.2 ? [{ dot: ribs(rowing(1)).setX(0.12), label: 'Just below your ribs', side: 1, dy: 70 }, { dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.03), label: 'Elbows back', side: 1, dy: -56 }] : []),
    },
    {
      title: 'Lower', text: 'Breathe in. Take two seconds, until your arms hang long. Keep your back still.',
      seconds: 5, still: 3.4, view: { ...SIDE, dist: 3.1 }, pose: (t) => rowing(lowering(t)),
      marks: (rig, t) => [backLine(rig.F), ...(t > 3 ? [{ dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.03), label: 'Arms long', side: -1, dy: 0 } as Mark] : [])],
    },
    {
      title: 'Heaving it up', text: 'Don’t swing your back up to move the bar. Keep your chest still and pull with your arms. If you can’t, go lighter.',
      seconds: 7.7, still: 5.7, view: { ...SIDE, dist: 3.8, at: [0, 0.84, 0] }, pose: heaving,
      badge: (t) => (t > 0.3 && t < 2.6 ? 'Mistake' : t > 3.9 ? 'Correct' : null), marks: (rig) => [backLine(rig.F)],
    },
    {
      title: 'Rounding your back', text: 'Keep your back flat. If it rounds, bend over less. If that doesn’t fix it, stop the set.',
      seconds: 6, still: 5.4, view: { ...SIDE, dist: 3.3, at: [0, 0.8, 0] }, pose: curling,
      badge: (t) => (t < 2.6 ? 'Mistake' : t > 4 ? 'Correct' : null), marks: (rig) => [backLine(rig.F)],
    },
    {
      title: 'Stand up first', text: 'After your last rep, let your arms hang long. Push your hips forward and stand tall.',
      seconds: 5, still: 1.8, view: TALL_SIDE, pose: (t) => noRack(folding(along([[0.7, LESS], [3, 0]], t)[0])),
      marks: (rig, t) => (t > 0.6 && t < 2.7 ? [{ arrow: [outer(rig.F.TL.o, 0.2), outer(rig.F.TL.o, 0.2).add(V(0, 0, 0.19))] }] : []),
    },
    {
      title: 'Put it back', text: 'Walk in until the bar touches both uprights. Bend your knees to lower it. Check both hooks, then let go.',
      seconds: 6.6, still: 3.2, view: { ...RACKED, az: 101 }, then: { view: { ...RACKED, az: 128, el: 10 }, from: 1.7 }, pose: putBack,
      marks: (_rig, t) => (t > 3 && t < 4.4 ? [{ dot: V(RACK_X, HOOK.y, HOOK.z), label: 'On both hooks', side: -1, dy: -60 }, { dot: V(-RACK_X, HOOK.y, HOOK.z) }] : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t finish or stand up? Let your arms hang long. Bend your knees to lower the bar onto both safety bars, then let go.',
      seconds: 7.8, still: 4.1, view: { ...RACKED, az: 74, el: 9, at: [0, 0.76, 0.02] }, pose: failing,
      badge: (t) => (t > 0.8 && t < 1.9 ? 'Stuck' : null),
      marks: (rig, t) => (t > 2.3 && t < 3.6 ? [{ line: [rig.F.TL.o, rig.F.SL.o, rig.F.FL.o].map((o) => outer(o, 0.2)) }, { dot: outer(rig.F.SL.o, 0.2), label: 'Bend your knees', side: 1, dy: -40 }] : t > 3.6 && t < 5.5 ? [{ dot: V(RACK_X, SAFETY, CAUGHT.z), label: 'On the safety bars', side: 1, dy: 44 }, { dot: V(-RACK_X, SAFETY, CAUGHT.z) }] : []),
    },
    {
      title: 'Your turn', text: 'Start with a light or empty bar and go slowly. Stop if you feel pain.',
      seconds: rep * 2 + 0.7, still: 2, view: row.view, pose: (t) => rowing(once((x) => momentAt(row, x).depth, rep * 2)(t)),
      caption: (t) => { if (t >= rep * 2) return 'Finished? Stand tall, then put it back'; const p = row.phases[momentAt(row, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
