import { LEN, V, both, lerp } from '../figure';
import { CHEST, pair, shoulderIn, standing, type Girdle } from '../stand';
import type { Lift } from '../lift';

export const lift: Lift = {
  name: 'Dumbbell Shoulder Press',
  title: 'Dumbbell shoulder press',
  main: ['front shoulder', 'triceps'],
  help: ['side shoulder', 'traps', 'abs'],
  steady: ['abs'],
  view: { az: 34, el: 8, dist: 4.3, at: [0, 1.12, 0] },
  views: [['Angle', 34], ['Side', 90], ['Front', 0], ['Back', 180]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Press', cue: 'Breathe out', seconds: 1.5, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.1, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Stand with your feet about hip width apart. Wrap your thumbs around the handles. Bring the dumbbells to your shoulders one at a time. Hold them beside your head at about ear height, palms forward, wrists over your elbows. Point your elbows out and slightly forward. Tighten your middle and squeeze your buttocks.'],
    ['Press', 'Press both dumbbells up and slightly inward until your arms are straight above your shoulders. They don’t need to touch. Hold briefly.'],
    ['Lower', 'Take about two seconds to lower the dumbbells to about ear height, or stop higher if that’s more comfortable. After your last rep, bring your elbows in and lower the weights one at a time to your sides. Bend your hips and knees to put them down.'],
  ],
  lookFor: 'From the front, your wrists start over your elbows, and the dumbbells rise together and move slightly inward. From the side, your body stays upright and your lower back doesn’t arch more.',
  mistake: 'Leaning back to push the weights up. Keep your ribs down and your middle tight. If you still lean, use less weight or sit against an upright bench. Start light, and stop if you feel sharp pain.',

  pose(d) {
    const girdle: Girdle = [lerp(0.004, -0.012, d), lerp(0, 0.03, d), lerp(-0.004, 0, d)];
    const sh = shoulderIn(CHEST, 1, girdle);
    const topX = 0.205;
    const top = sh.y + Math.sqrt(((LEN.upper + LEN.fore) * 0.9985) ** 2 - (topX - sh.x) ** 2 - (0.02 - sh.z) ** 2);
    // The dumbbells come together mostly in the upper half, so the forearms stay upright.
    const x = lerp(0.425, topX, d ** 1.5);
    return standing(both((s) => ({
      hand: V(s * x, lerp(1.535, top, d), lerp(0.075, 0.02, d)), pole: V(s, lerp(-0.7, -0.5, d), 0.32), girdle, front: V(0, 0.2, -1), over: V(0, 0, -1),
    })), { shoulders: sh.clone().setX(0) });
  },
  gear: (m) => pair(m, () => V(1, 0, 0)),
};
