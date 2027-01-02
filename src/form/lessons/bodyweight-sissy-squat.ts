import { SIDES, V, type Frames, type Pose } from '../figure';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, outer } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { HOLD, lift as squat, sissy, squatting, type Sissy } from '../lifts/bodyweight-sissy-squat';

const rep = (d: number) => squatting(sissy(d));
const numbers = (o: Sissy) => [o.heel, o.shin, o.thigh, o.trunk ?? -o.thigh];
/** From one way of standing to the next, as plain numbers. */
export const posed = ([heel, shin, thigh, trunk]: number[]): Pose => squatting({ heel, shin, thigh, trunk });
const TALL = numbers(sissy(0));
/** An ordinary squat: the heels down, the hips back and the chest forward. */
const SAT: number[] = [0, 20, 52, 30];

// ---- what each step plays
const testing = (t: number) => posed(along([[1.2, ...TALL], [2, TALL[0], 1, 1.5, -6], [3.4, TALL[0], 1, 1.5, -6], [4.2, ...TALL]], t));
const down = (t: number) => rep(along([[0.5, 0], [3.1, 1]], t)[0]);
const up = (t: number) => rep(along([[0.4, 1], [2.2, 0]], t)[0]);
const shallow = (t: number) => rep(along([[0.5, 0], [2.1, 0.4], [2.6, 0.4], [4, 0], [4.3, 0], [5.9, 0.4], [6.3, 0.4], [7.4, 0]], t)[0]);
const sitting = (t: number) => posed(along([[0.4, ...TALL], [2, ...SAT], [2.9, ...SAT], [4.1, ...TALL], [4.4, ...TALL], [6.8, ...numbers(sissy(0.9))], [7.3, ...numbers(sissy(0.9))]], t));
const stuck = (t: number) => posed(along([[0, ...numbers(sissy(1))], [0.9, ...numbers(sissy(1))], [2.5, 0, 24, 50, 26], [3.1, 0, 24, 50, 26], [5, ...TALL]], t));

const once = repSeconds(squat);
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...squat.view };
const SIDE: View = { az: -90, el: 4, dist: 3.8, at: [0, 0.82, 0.05] };
const FRONT: View = { az: -8, el: 8, dist: 3.8, at: [0.08, 0.8, 0.1] };
/** Knees, hips and shoulders, on the side that is seen. */
const line = (F: Frames): Mark[] => { const pts = [F.SR.o, F.TR.o, F.UR.o].map((v) => outer(v, -0.26)); return [{ line: pts }, ...pts.map((dot) => ({ dot }))]; };

export const lesson: Lesson = {
  name: squat.name,
  lift: squat,
  rests: { post: HOLD },
  steps: [
    {
      title: 'Find a support', text: 'Stand beside something fixed, like a post on a rack. Hold it with one hand, thumb around. Pull hard: it must not move or tip.',
      seconds: 9.2, still: 2.8, view: ANGLE, pose: testing,
      marks: (_rig, t) => (t > 1 && t < 5 ? [{ dot: HOLD.clone().add(V(0, 0.2, 0.07)), label: 'Can’t move', side: 1, dy: -50 }] : []),
    },
    {
      title: 'Set your feet', text: 'Feet hip width apart, toes forward. Squeeze your buttocks and tighten your middle, so thighs and body make one line.',
      seconds: 7, still: 4.4, view: FRONT, then: { view: SIDE, from: 2.6 }, pose: (t) => ({ ...rep(0), brace: 0.6 * smooth((t - 2.6) / 1.2) }),
      marks: (rig, t) => (t > 3.6 ? line(rig.F) : []),
    },
    {
      title: 'Lower', text: 'Breathe in. Let your knees move forward and heels rise as your thighs and body lean back together. Stop before your hips bend.',
      seconds: 7.4, still: 3.6, view: SIDE, pose: down, caption: (t) => (t > 3.4 ? PAUSED : ''),
      marks: (rig, t) => [...line(rig.F), ...(t > 3.4 ? [{ dot: outer(rig.F.FR.o, -0.15), label: 'Heels up', side: -1 as const, dy: 40 }] : [])],
    },
    {
      title: 'Stand up', text: 'Breathe out. Push through the balls of your feet until you stand tall. Help with your hand as much as you need.',
      seconds: 7, still: 1.4, view: SIDE, pose: up,
      marks: (rig, t) => (t < 2.6 ? line(rig.F) : []),
    },
    {
      title: 'Start small', text: 'Begin with small bends and go lower over weeks. Your knees point the same way as your toes.',
      seconds: 7.8, still: 2.4, view: FRONT, pose: shallow,
      marks: (rig) => SIDES.flatMap(([k]): Mark[] => [{ ring: rig.F[`S${k}`].o.clone(), r: 0.08 }, { line: [rig.F[`F${k}`].o.clone().setY(0.005), rig.F[`F${k}`].o.clone().setY(0.005).addScaledVector(rig.F[`F${k}`].z, 0.3).setY(0.005)], end: true }]),
    },
    {
      title: 'Sitting your hips back', text: 'Don’t sit back as in an ordinary squat. Keep your hips straight, lean back with your thighs and go less far.',
      seconds: 7.6, still: 2.4, view: SIDE, pose: sitting,
      badge: (t) => (t > 0.5 && t < 4 ? 'Mistake' : t > 4.3 ? 'Correct' : null),
      marks: (rig) => line(rig.F),
    },
    {
      title: 'If you get stuck', text: 'Don’t let go. Bend your hips, put your heels down and pull yourself up with your hand.',
      seconds: 6.4, still: 2.7, view: ANGLE, pose: stuck,
      badge: (t) => (t < 1 ? 'Stuck' : null),
      marks: (rig, t) => (t > 2.3 && t < 3.6 ? [{ dot: outer(rig.F.FR.o, -0.15), label: 'Heels down', side: -1, dy: 40 }] : []),
    },
    {
      title: 'Your turn', text: 'Hold with your other hand for the next set. Stop if you feel pain in your knee.',
      seconds: once * 2 + 1.2, still: 2, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(squat, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Finished? Both feet flat, then let go'; const p = squat.phases[momentAt(squat, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
