import { V, at, both, rad, type Frames, type Pose } from '../figure';
import { fromFloor } from '../floor-bells';
import { smooth, type Lesson, type Mark } from '../lesson';
import { type Gear, type Materials } from '../gear';
import { BELL_FLOOR, along, hangingArms, outer, withBells } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { PALMS_DOWN, PALMS_UP, going, lift as curl, zottman } from '../lifts/dumbbell-zottman-curl';

/** Curled this far, the palms turned this far toward facing up, in degrees. */
export const held = (up: number, palms: number) => withBells(zottman(up, palms));
const rep = (d: number) => held(...going(d));
const play = (...keys: [second: number, up: number, palms: number][]) => (t: number) => { const [up, palms] = along(keys, t); return held(up, palms); };

// ---- what each step plays
const up = play([0.5, 0, PALMS_UP], [2.2, 1, PALMS_UP]);
const turn = play([0.9, 1, PALMS_UP], [2.5, 1, PALMS_DOWN]);
const down = play([0.4, 1, PALMS_DOWN], [3.2, 0, PALMS_DOWN]);
const back = play([0.9, 0, PALMS_DOWN], [2.4, 0, PALMS_UP]);
const early = play([0.3, 0, PALMS_UP], [2.1, 1, PALMS_DOWN], [2.9, 1, PALMS_DOWN], [4.3, 0, PALMS_UP], [4.6, 0, PALMS_UP], [6.2, 1, PALMS_UP], [6.4, 1, PALMS_UP], [7.6, 1, PALMS_DOWN]);

// ---- the way out: thumbs up, where the grip is strongest, then down to the sides and onto the floor
const SIDE = 3.1;
const DOWN = 3.8;
const ROLL = rad(30);
const { pickUp } = fromFloor(zottman(0, 0));
function gettingOut(t: number): Pose {
  if (t >= DOWN) return pickUp(3.8 - Math.min(3.8, t - DOWN));
  const [up, palms] = along([[0.4, 0.5, PALMS_DOWN], [1.5, 0.5, 0], [SIDE, 0, 0]], t);
  const p = zottman(up, palms);
  const w = smooth((t - SIDE) / (DOWN - SIDE));
  const hang = hangingArms(p);
  p.arm = both((s, k) => {
    const [a, z] = [p.arm[k], hang[k]];
    if (!w) return a;
    return { ...z, hand: a.hand.clone().lerp(z.hand, w), pole: a.elbow!.clone().sub(a.hand).normalize().lerp(z.pole!, w), girdle: a.girdle!.map((v, i) => v + (z.girdle![i] - v) * w) as [number, number, number], thumb: a.thumb!.clone().lerp(V(0, 0, 1), w).normalize(), over: a.over!.clone().lerp(V(s, 0, 0), w).normalize() };
  });
  p.at = { roll: V(w * ROLL, 0, 0) };
  return withBells(p);
}
/** The same way back: off the floor, hands in front of the thighs, palms forward. */
function picking(t: number): Pose {
  if (t < 3.8) return pickUp(t);
  if (t < 4.5) return gettingOut(DOWN - (t - 3.8));
  return held(0, along([[4.5, 0], [5.4, PALMS_UP]], t)[0]);
}
/** In the hands the dumbbells turn as the hands do. On the way down they roll a twelfth of a turn, which brings a flat side to the floor. */
function turning(m: Materials): Gear {
  const held = curl.gear!(m);
  const loose = Object.entries(held.parts).map(([name, o]) => [name.split(' ')[0], o] as const);
  return {
    ...held,
    move(p, F, eye) {
      if (p.arm.L.thumb && p.arm.L.over) {
        held.move(p, F, eye);
        for (const [, o] of loose) o.rotateZ(p.at?.roll?.x ?? 0);
      } else for (const [name, o] of loose) { o.position.copy(p.at![name]); o.quaternion.setFromUnitVectors(V(0, 0, 1), p.at![`${name} end`].clone().sub(p.at![name]).normalize()); }
    },
  };
}

const once = repSeconds(curl);
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...curl.view };
const OUT: View = { ...curl.view, az: 52, dist: 4.2, at: [0, 0.86, 0.06] };
const ARMS: View = { az: 76, el: 5, dist: 3.3, at: [0, 1.06, 0.06] };
const HANDS: View = { az: 20, el: 12, dist: 2.7, at: [0, 1.1, 0.15] };
const upper = (F: Frames): Mark => ({ line: [outer(F.UL.o, F.UL.o.x + 0.07), outer(F.AL.o, F.AL.o.x + 0.07)] });
/** The left handle, and a little beyond each end. */
const handle = (p: ReturnType<typeof held>): Mark[] => (['left', 'right'] as const).map((name) => { const way = p.at![`${name} end`].clone().sub(p.at![name]).normalize(); return { line: [p.at![name].clone().addScaledVector(way, -0.19), p.at![name].clone().addScaledVector(way, 0.19)] }; });

export const lesson: Lesson = {
  name: curl.name,
  lift: { ...curl, gear: turning },
  rests: { bells: BELL_FLOOR },
  steps: [
    {
      title: 'Pick them up', text: 'Use lighter dumbbells than you curl. Bend your hips and knees to pick them up. Stand tall, palms forward.',
      seconds: 7.2, still: 5.8, view: OUT, pose: picking,
      marks: (rig, t) => (t > 5.3 ? [{ dot: rig.hands.L.root.position.clone(), label: 'Palms forward', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Curl, palms up', text: 'Elbows by your sides, palms forward. Breathe out and curl both up. Stop before your elbows drift forward.',
      seconds: 6.6, still: 3.8, view: ANGLE, then: { view: ARMS, from: 2.2 }, pose: up, caption: (t) => (t > 2.4 ? PAUSED : ''),
      marks: (rig, t) => [upper(rig.F), ...(t > 3 ? [{ dot: at(rig.F.UL, 0.02, 0.16, 0.05), label: 'Biceps', side: -1, dy: 70 } as Mark] : [])],
    },
    {
      title: 'Turn at the top', text: 'Stay there. Take a full second to turn your palms down, thumbs passing the top. Your elbows stay still.',
      seconds: 6.6, still: 3.4, view: HANDS, pose: turn,
      marks: (_rig, t) => [...handle(turn(t)), ...(t > 2.7 ? [{ dot: turn(t).arm.L.hand.clone(), label: 'Palms down', side: 1, dy: -70 } as Mark] : [])],
    },
    {
      title: 'Lower, palms down', text: 'Breathe in. Take two to three seconds to lower them, palms still down. Keep your wrists straight.',
      seconds: 6.4, still: 2, view: ARMS, pose: down,
      marks: (rig, t) => [upper(rig.F), ...(t > 0.3 && t < 3 ? [{ line: [outer(rig.F.AL.o, rig.F.AL.o.x + 0.06), outer(down(t).arm.L.hand, down(t).arm.L.hand.x + 0.06)], label: 'Straight wrist', up: 34 } as Mark] : [])],
    },
    {
      title: 'Turn back', text: 'Arms almost straight? Stop there, then turn your palms forward again for the next rep.',
      seconds: 5.6, still: 3.2, view: { ...HANDS, at: [0, 0.92, 0.12] }, pose: back,
      marks: (_rig, t) => [...handle(back(t)), ...(t > 2.5 ? [{ dot: back(t).arm.L.hand.clone(), label: 'Palms forward', side: 1, dy: -70 } as Mark] : [])],
    },
    {
      title: 'Turning on the way', text: 'Don’t turn your hands while they travel. Curl, stop, turn, then lower. Your elbows stay still.',
      seconds: 8.4, still: 1.4, view: HANDS, pose: early,
      badge: (t) => (t < 4.2 ? 'Mistake' : t > 4.5 ? 'Correct' : null),
      marks: (rig, t) => (rig.F.WL.o.y > 0.95 ? handle(early(t)) : []),
    },
    {
      title: 'Done or stuck', text: 'Wrists or grip giving out? Turn your thumbs up and lower them. Then bend your hips and knees and set them down.',
      seconds: 8.4, still: 1.7, view: OUT, pose: gettingOut,
      marks: (rig, t) => (t > 1 && t < 2.6 ? [{ dot: rig.hands.L.root.position.clone(), label: 'Thumbs up', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Your turn', text: 'Follow along at this pace. Stop if you feel pain in your wrist or elbow.',
      seconds: once + 2, still: 1.6, view: ANGLE, pose: (t) => rep(t < once ? momentAt(curl, t).depth : 0),
      caption: (t) => { if (t >= once) return 'Palms forward, ready for the next rep'; const p = curl.phases[momentAt(curl, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
