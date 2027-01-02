import { SIDES, V, at, both, rad, type Frames, type Pose } from '../figure';
import { type Lesson, type Mark } from '../lesson';
import { BELL_FLOOR, along, bells, outer, withBells } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { lift as curl } from '../lifts/dumbbell-hammer-curl';

const rep = (d: number): Pose => withBells(curl.pose(d));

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
      title: 'Curl', text: 'Elbows by your sides. Breathe out and bring both up, thumbs leading. Stop before your elbows lift forward.',
      seconds: 6.5, still: 3.9, view: ANGLE, then: { view: ARMS, from: 2.1 }, pose: up, caption: (t) => (t > 2.3 ? PAUSED : ''),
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
      title: 'Your turn', text: 'Follow along at this pace. Stop if you feel pain.',
      seconds: once * 2 + 2, still: 1.8, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(curl, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? Put them down with your legs'; const p = curl.phases[momentAt(curl, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
