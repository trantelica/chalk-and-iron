import { V, type Frames, type Pose } from '../figure';
import { smooth, type Lesson, type Mark } from '../lesson';
import { along, outer, strode } from '../lesson-kit';
import { momentAt, repSeconds, type View } from '../lift';
import { PULLEY, WOUND, bayesian, lift as curl } from '../lifts/cable-bayesian-curl';

/** How far back toward the machine the weights come to rest. */
export const NEAR = (() => { const d = PULLEY.clone().sub(bayesian(0).at!.handle); return d.z + Math.sqrt(WOUND ** 2 - d.x ** 2 - d.y ** 2); })();
const WALK = 2.6;
/** Coming forward from where the weights rest, one foot at a time. */
const walked = (u: number): Pose => strode(bayesian(0), NEAR, u, 0.02, 'R');

// ---- what each step plays
const up = (t: number) => bayesian(along([[0.4, 0], [2, 1]], t)[0]);
const down = (t: number) => bayesian(along([[0.3, 1], [3, 0]], t)[0]);
const swinging = (t: number) => { const [d, swing, over] = along([[0.3, 0, 0, 0], [1.9, 1, 46, 7], [2.8, 1, 46, 7], [4.3, 0, 0, 0], [4.6, 0, 0, 0], [6.2, 1, 0, 0], [7, 1, 0, 0]], t); return bayesian(d, swing, over); };

const once = repSeconds(curl);
const PAUSED = 'Paused to show you';
const ANGLE: View = { ...curl.view };
const WIDE: View = { ...ANGLE, at: [-0.05, 0.9, -0.55], dist: 4.7 };
const SIDE: View = { az: 270, el: 4, dist: 3.1, at: [0, 1.06, 0] };
const upper = (F: Frames): Mark => ({ line: [outer(F.UR.o, F.UR.o.x - 0.07), outer(F.AR.o, F.AR.o.x - 0.07)] });
/** Straight down from the shoulder, to see the arm against. */
const plumb = (F: Frames): Mark => { const o = outer(F.UR.o, F.UR.o.x - 0.07); return { line: [o, o.clone().add(V(0, -0.42, 0))], dash: true }; };

export const lesson: Lesson = {
  name: curl.name,
  lift: curl,
  rests: { behind: { pulley: PULLEY, wound: WOUND, apart: 0, right: true } },
  steps: [
    {
      title: 'Take the handle', text: 'Set the pulley low and check the clip is closed. Hold the handle palm forward, thumb around it. Face away from the machine.',
      seconds: 8.6, still: 3, view: WIDE, pose: () => walked(0),
      marks: (_rig, t) => (t > 0.8 ? [{ dot: PULLEY.clone(), label: 'Pulley low', side: 1, dy: 60 }] : []),
    },
    {
      title: 'Step forward', text: 'Step forward until the weights lift and stay up. Your opposite foot goes ahead, knees soft.',
      seconds: 5.4, still: 4, view: WIDE, pose: (t) => walked(smooth((t - 0.4) / WALK)),
    },
    {
      title: 'Arm behind you', text: 'Let your arm hang a little behind you, cable beside your body. Keep that shoulder down and relaxed.',
      seconds: 6.2, still: 3, view: SIDE, pose: () => bayesian(0), caption: () => PAUSED,
      marks: (rig, t) => (t > 0.6 ? [plumb(rig.F), upper(rig.F), { dot: outer(rig.F.AR.o, rig.F.AR.o.x - 0.07), label: 'A little behind', side: -1, dy: 54 }] : []),
    },
    {
      title: 'Curl', text: 'Breathe out and bend your elbow, wrist straight. Your upper arm stays where it is. Stop before your elbow comes forward.',
      seconds: 6.6, still: 3.4, view: SIDE, pose: up, caption: (t) => (t > 2.3 ? PAUSED : ''),
      marks: (rig, t) => [plumb(rig.F), upper(rig.F), ...(t > 2.3 ? [{ dot: outer(rig.F.AR.o, rig.F.AR.o.x - 0.07), label: 'Elbow stays back', side: -1, dy: 54 } as Mark] : [])],
    },
    {
      title: 'Lower', text: 'Breathe in. Take two to three seconds to let your arm go back, until it’s almost straight.',
      seconds: 5.8, still: 4, view: SIDE, pose: down,
      marks: (rig) => [plumb(rig.F), upper(rig.F)],
    },
    {
      title: 'Elbow swinging forward', text: 'Don’t swing your elbow forward or lean to finish. Keep it behind your ribs and use less weight.',
      seconds: 7.8, still: 2.4, view: SIDE, pose: swinging,
      badge: (t) => (t > 0.6 && t < 4.2 ? 'Mistake' : t > 4.5 ? 'Correct' : null),
      marks: (rig) => [plumb(rig.F), upper(rig.F)],
    },
    {
      title: 'Done or stuck', text: 'Can’t finish a rep? Let your arm go back slowly. Step back until the weights rest, then let go and switch arms.',
      seconds: 8, still: 5.6, view: WIDE, pose: (t) => (t < 2.2 ? bayesian(along([[0.2, 1], [2.1, 0]], t)[0]) : walked(1 - smooth((t - 2.3) / WALK))),
      marks: (rig, t) => (t > 5.1 ? [{ dot: rig.hands.R.root.position.clone(), label: 'Now let go', side: 1, dy: -60 }] : []),
    },
    {
      title: 'Your turn', text: 'Start light. If the stretch is too much, keep your arm nearer your side. Stop if the front of your shoulder hurts.',
      seconds: once + 2.8, still: 2.4, view: ANGLE, pose: (t) => bayesian(t < once ? momentAt(curl, t).depth : 0),
      caption: (t) => { if (t >= once) return 'Next: the other arm, your other foot ahead'; const p = curl.phases[momentAt(curl, t).phase]; return `${p.caption}: ${p.cue.toLowerCase()}`; },
    },
  ],
};
