import { SIDES, V, at, both, rad, type Frames, type Pose } from '../figure';
import { LEFT_ON_FLOOR, fromFloor, onFloor } from '../floor-bells';
import { smooth, type Lesson, type Mark } from '../lesson';
import { BELL_FLOOR, along, bells, bodyOf, hangingArms, moving, outer, withBells, type Body } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as curl } from '../lifts/dumbbell-hammer-curl';

const START = curl.pose(0);
const { bent, pickUp } = fromFloor(START);
const rep = (d: number): Pose => withBells(curl.pose(d));
/** From hanging at the sides (0) to the start of the rep (1). */
const HANGING: Body = { ...bodyOf(START), hand: hangingArms(bent(0)).L.hand, elbow: V(0.5, 0, -1), thumb: V(0, 0, 1), girdle: V(-0.004, -0.012, 0) };
const READY: Body = { ...bodyOf(START), thumb: START.arm.L.thumb!.clone() };
const settling = (t: number): Pose => (t >= 1.5 ? rep(0) : withBells(moving([[0.3, HANGING], [1.5, READY]], t, START)));

/** The same moment of the rep with the hands turned this far toward palms up, in degrees. */
export function turned(d: number, palms: number): Pose {
  const p = curl.pose(d);
  p.arm = both((s, k) => {
    const a = p.arm[k];
    const fore = a.hand.clone().sub(a.elbow!).normalize();
    for (const v of [a.thumb!, a.over!]) v.addScaledVector(fore, -v.dot(fore)).normalize().applyAxisAngle(fore, -s * rad(palms));
    return a;
  });
  return withBells(p);
}

// ---- what each step plays
const up = (t: number) => rep(along([[0.5, 0], [2.1, 1]], t)[0]);
const down = (t: number) => rep(along([[0.1, 1], [2.5, 0]], t)[0]);
function turning(t: number): Pose {
  const [d] = along([[0.3, 0], [1.9, 1], [2.7, 1], [4.4, 0], [4.6, 0], [6.1, 1], [6.5, 1], [8.7, 0]], t);
  const [palms] = along([[0.5, 0], [1.8, 88], [2.7, 88], [4.1, 0]], t);
  return turned(d, palms);
}
const stuck = (t: number) => rep(along([[0.2, 0], [1.3, 0.5], [2, 0.44], [4, 0]], t)[0]);
const PUT = 1.1;
const putDown = (t: number) => (t < PUT ? settling(1.5 - (t / PUT) * 1.2) : pickUp(Math.max(0, 3.8 - (t - PUT))));

const once = repSeconds(curl);
/** Said while the figure stands still only so that it can be looked at. */
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...curl.view };
const ARMS: View = { az: 76, el: 5, dist: 3.3, at: [0, 1.06, 0.06] };
const FRONT: View = { az: 14, el: 7, dist: 2.9, at: [0, 1.12, 0.1] };
const upper = (F: Frames): Mark => ({ line: [outer(F.UL.o, F.UL.o.x + 0.07), outer(F.AL.o, F.AL.o.x + 0.07)] });
/** The way the hand goes as the elbow bends. */
const tangent = (F: Frames) => { const r = F.WL.o.clone().sub(F.AL.o); return V(0, r.z, -r.y).normalize(); };
/** Each handle, from its little-finger end to its thumb end and a little beyond. */
const handles = (p: Pose): Mark[] => (['left', 'right'] as const).map((name): Mark => { const way = p.at![`${name} end`].clone().sub(p.at![name]).normalize(); return { line: [p.at![name].clone().addScaledVector(way, -0.17), p.at![name].clone().addScaledVector(way, 0.2)] }; });

export const lesson: Lesson = {
  name: curl.name,
  lift: { ...curl, gear: bells },
  rests: { bells: BELL_FLOOR },
  steps: [
    {
      title: 'Set up', text: 'Clear the floor around you. Stand with your feet hip width apart, one light dumbbell outside each foot.',
      seconds: 6.6, still: 3, view: ANGLE, pose: () => pickUp(0),
      marks: () => [{ dot: LEFT_ON_FLOOR.clone().add(V(0, 0.05, 0)), label: 'Outside your foot', side: 1, dy: -44 }, { dot: onFloor(-1).add(V(0, 0.05, 0)) }],
    },
    {
      title: 'Pick them up', text: 'Bend your hips and knees, back flat. Wrap your thumbs around the handles. Stand up with your legs.',
      seconds: 6.4, still: 2.4, view: { az: 62, el: 14, dist: 2.1, at: [0.12, 0.36, 0.03] }, then: { view: { ...ANGLE, az: 62, dist: 4, at: [0, 0.86, 0] }, from: 2.8 }, pose: (t) => pickUp(t < 2.4 ? t - 0.4 : Math.max(2, t - 0.9)),
    },
    {
      title: 'Get set', text: 'Stand tall, knees soft, palms facing your legs. Keep your elbows by your sides and tighten your middle.',
      seconds: 6.2, still: 4, view: ANGLE, pose: (t) => ({ ...settling(t), brace: smooth((t - 1.6) / 1.2) }),
      marks: (rig, t) => (t > 1.7 ? [upper(rig.F), { dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.07), label: 'By your sides', side: 1, dy: -40 }] : []),
    },
    {
      title: 'Curl', text: 'Breathe out. Bend your elbows to bring both up, thumbs leading. Stop before your elbows lift forward.',
      seconds: 5.8, still: 3.9, view: ANGLE, then: { view: ARMS, from: 2.1 }, pose: up, caption: (t) => (t > 2.3 ? PAUSED : ''),
      marks: (rig, t) => [upper(rig.F), ...(t > 0.5 && t < 2 ? [{ arrow: [rig.F.WL.o.clone(), rig.F.WL.o.clone().add(tangent(rig.F).multiplyScalar(0.19))] } as Mark] : t > 3 ? [{ dot: at(rig.F.UL, 0.02, 0.16, 0.05), label: 'Biceps', side: -1, dy: 70 } as Mark] : [])],
    },
    {
      title: 'Check your grip', text: 'Palms face each other the whole way, like holding two hammers. Keep your wrists straight and the thumb side leading.',
      seconds: 6.6, still: 4, view: FRONT, pose: () => rep(0.62), caption: () => PAUSED,
      marks: (_rig, t) => (t > 0.5 ? [...handles(rep(0.62)), ...SIDES.slice(0, 1).map(([k]): Mark => ({ dot: rep(0.62).arm[k].hand.clone().addScaledVector(rep(0.62).arm[k].thumb!, 0.05), label: 'Thumb side up', side: 1, dy: -70 }))] : []),
    },
    {
      title: 'Lower', text: 'Breathe in. Take two seconds to lower them, until your arms are almost straight. Don’t let them drop.',
      seconds: 6, still: 3.8, view: ARMS, pose: down,
      marks: (rig, t) => [upper(rig.F), ...(t > 3 ? [{ dot: outer(rig.F.AL.o, rig.F.AL.o.x + 0.07), label: 'Almost straight', side: 1, dy: 70 } as Mark] : [])],
    },
    {
      title: 'Turning your palms up', text: 'Don’t turn your palms up as you curl. Keep them facing each other. If your body swings, use less weight.',
      seconds: 9, still: 2.4, view: FRONT, pose: turning,
      badge: (t) => (t < 4.3 ? 'Mistake' : t > 4.5 ? 'Correct' : null),
      marks: (rig, t) => (rig.F.WL.o.y > 1 ? handles(turning(t)) : []),
    },
    {
      title: 'If you get stuck', text: 'Can’t finish? Don’t swing or lean back. Lower both slowly to your sides, then put them down.',
      seconds: 6.2, still: 1.7, view: ANGLE, pose: stuck, badge: (t) => (t > 1 && t < 2.4 ? 'Stuck' : null),
    },
    {
      title: 'Put them down', text: 'Bend your hips and knees, back flat. Set both on the floor outside your feet, then let go.',
      seconds: 6.6, still: 3.4, view: { ...ANGLE, az: 62, at: [0, 0.86, 0] }, pose: putDown,
      marks: (_rig, t) => (t > PUT + 1.9 && t < PUT + 3.4 ? [{ dot: LEFT_ON_FLOOR.clone().add(V(0, 0.05, 0)), label: 'Down first', side: 1, dy: -44 }] : []),
    },
    {
      title: 'Your turn', text: 'Pick them up again for two slow, even reps. Stop if you feel pain.',
      seconds: once * 2 + 2, still: 1.8, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(curl, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? Put them down with your legs'; const p = curl.phases[momentAt(curl, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
