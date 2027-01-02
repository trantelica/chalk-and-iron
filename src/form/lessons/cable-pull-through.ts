import { V, type Frames, type Pose } from '../figure';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, backLine, outer, strode } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { HALF, PULLEY, WOUND, lift as pull, pulling, through, type Through } from '../lifts/cable-pull-through';

/** The same pose, with where the rope is for the checks. */
const own = (o: Through): Pose => { const p = pulling(o); p.at!.handle = p.at!['between the hands'].clone(); return p; };
const rep = (d: number) => own(through(d));
const numbers = (o: Through) => [o.shin, o.thigh, o.lean, o.arms];
export const posed = ([shin, thigh, lean, arms]: number[]) => own({ shin, thigh, lean, arms });
/** Reaching back between the legs for the rope. */
const REACH: Through = { ...through(1), lean: 64, arms: 40 };
/** A squat instead of a hinge: the knees bend and the hips go down. */
const SQUAT: Through = { shin: 26, thigh: 52, lean: 30, arms: 12 };

/** How far back toward the machine the weights come to rest, reaching for the rope. */
export const NEAR = (() => { const d = PULLEY.clone().sub(own(REACH).at!.handle); return d.z + Math.sqrt(WOUND ** 2 - d.y ** 2); })();
/** Standing up with the rope, then walking forward; `t` 0 to 4.6. */
const walking = (t: number) => strode(posed(along([[0.5, ...numbers(REACH)], [2.3, ...numbers(through(0))]], t)), NEAR, smooth((t - 2.3) / 2.3), 0.05);

// ---- what each step plays
const back = (t: number) => rep(along([[0.4, 0], [3, 1]], t)[0]);
const forward = (t: number) => rep(along([[0.4, 1], [2.1, 0]], t)[0]);
const squatting = (t: number) => posed(along([[0.3, ...numbers(through(0))], [2, ...numbers(SQUAT)], [2.9, ...numbers(SQUAT)], [4.2, ...numbers(through(0))], [4.5, ...numbers(through(0))], [6.6, ...numbers(through(1))], [7.2, ...numbers(through(1))]], t));

const once = repSeconds(pull);
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...pull.view };
const WIDE: View = { az: 74, el: 9, dist: 4.7, at: [0, 0.8, -0.55] };
const SIDE: View = { az: 90, el: 4, dist: 3.9, at: [0, 0.82, -0.15] };
const legs = (F: Frames): Mark[] => { const pts = [F.TL.o, F.SL.o, F.FL.o].map((v) => outer(v, 0.38)); return [{ line: pts }, { dot: pts[1] }]; };

export const lesson: Lesson = {
  name: pull.name,
  lift: pull,
  rests: { behind: { pulley: PULLEY, wound: WOUND, apart: HALF } },
  steps: [
    {
      title: 'Take the rope', text: 'Set the pulley low and check the clip is closed. Face away, reach back between your legs and take one end in each hand.',
      seconds: 8.8, still: 3, view: WIDE, pose: () => walking(0),
      marks: (_rig, t) => (t > 0.8 ? [{ dot: PULLEY.clone(), label: 'Pulley low', side: 1, dy: 56 }] : []),
    },
    {
      title: 'Walk forward', text: 'Stand up, then walk forward until the weights lift and stay up. Feet wider than your shoulders, knees soft.',
      seconds: 6.6, still: 5.2, view: WIDE, pose: walking,
    },
    {
      title: 'Hips back', text: 'Breathe in. Push your hips straight back and let the rope pull your hands between your thighs. Stop before your back rounds.',
      seconds: 7.2, still: 4, view: SIDE, pose: back, caption: (t) => (t > 3.3 ? PAUSED : ''),
      marks: (rig, t) => { const o = rig.F.P.o.clone().add(V(0.2, 0, -0.16)); return [backLine(rig.F), ...(t > 0.5 && t < 2.8 ? [{ arrow: [o, o.clone().add(V(0, 0, -0.17))] } as Mark] : [])]; },
    },
    {
      title: 'Hips forward', text: 'Breathe out. Squeeze your buttocks and drive your hips forward until you stand tall. Your arms only hold on.',
      seconds: 6.6, still: 1.2, view: SIDE, pose: forward,
      marks: (rig, t) => { const o = rig.F.P.o.clone().add(V(0.2, 0, 0.1)); return [...(t > 0.3 && t < 2 ? [{ arrow: [o, o.clone().add(V(0, 0, 0.17))] } as Mark] : []), ...(t > 2.3 ? [{ line: [rig.F.FL.o, rig.F.TL.o, rig.F.UL.o].map((v) => outer(v, 0.38)), label: 'Tall, not leaning back' } as Mark] : [])]; },
    },
    {
      title: 'Squatting it', text: 'Don’t squat down. Keep the same small bend in your knees and send your hips back.',
      seconds: 7.6, still: 2.4, view: SIDE, pose: squatting,
      badge: (t) => (t > 0.6 && t < 4.1 ? 'Mistake' : t > 4.4 ? 'Correct' : null),
      marks: (rig) => legs(rig.F),
    },
    {
      title: 'Done or stuck', text: 'Keep hold. Walk backward slowly, then bend down the way you picked it up. Let go only when the weights rest.',
      seconds: 7.2, still: 5.6, view: WIDE, pose: (t) => walking(4.6 - Math.max(0, t - 0.6)),
      marks: (rig, t) => (t > 5.3 ? [{ dot: rig.hands.L.root.position.clone(), label: 'Now let go', side: 1, dy: 56 }] : []),
    },
    {
      title: 'Your turn', text: 'Start light, or practice with no rope, hips back to tap a wall. Stop if you feel pain in your back.',
      seconds: once * 2 + 0.6, still: 2.6, view: ANGLE, pose: (t) => rep(t < once * 2 ? momentAt(pull, t % once).depth : 0),
      caption: (t) => { if (t >= once * 2) return 'Stand tall'; const p = pull.phases[momentAt(pull, t % once).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
