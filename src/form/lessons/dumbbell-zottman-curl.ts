import { at, type Frames } from '../figure';
import { type Lesson, type Mark } from '../lesson';
import { BELL_FLOOR, along, outer, withBells } from '../lesson-kit';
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

const once = repSeconds(curl);
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...curl.view };
const ARMS: View = { az: 76, el: 5, dist: 3.3, at: [0, 1.06, 0.06] };
const HANDS: View = { az: 20, el: 12, dist: 2.7, at: [0, 1.1, 0.15] };
const upper = (F: Frames): Mark => ({ line: [outer(F.UL.o, F.UL.o.x + 0.07), outer(F.AL.o, F.AL.o.x + 0.07)] });
/** The left handle, and a little beyond each end. */
const handle = (p: ReturnType<typeof held>): Mark[] => (['left', 'right'] as const).map((name) => { const way = p.at![`${name} end`].clone().sub(p.at![name]).normalize(); return { line: [p.at![name].clone().addScaledVector(way, -0.19), p.at![name].clone().addScaledVector(way, 0.19)] }; });

export const lesson: Lesson = {
  name: curl.name,
  lift: curl,
  rests: { bells: BELL_FLOOR },
  steps: [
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
      title: 'Turning on the way', text: 'Don’t turn your hands while they travel. Curl, stop, turn, then lower. If your wrists give way, use less weight.',
      seconds: 8.4, still: 1.4, view: HANDS, pose: early,
      badge: (t) => (t < 4.2 ? 'Mistake' : t > 4.5 ? 'Correct' : null),
      marks: (rig, t) => (rig.F.WL.o.y > 0.95 ? handle(early(t)) : []),
    },
    {
      title: 'Your turn', text: 'Use lighter dumbbells than you curl. Stop if you feel pain in your wrist or elbow.',
      seconds: once + 2, still: 1.6, view: ANGLE, pose: (t) => rep(t < once ? momentAt(curl, t).depth : 0),
      caption: (t) => { if (t >= once) return 'Finished? Put them down with your legs'; const p = curl.phases[momentAt(curl, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
