import { V, both, lerp } from '../figure';
import { CHEST, armBy, carried, curling, shoulderIn, standing, type Girdle } from '../stand';
import type { Lift } from '../lift';

export const lift: Lift = {
  name: 'Barbell Reverse Curl',
  title: 'Barbell reverse curl',
  main: ['forearms'],
  help: ['biceps'],
  mapNote: 'The muscle beneath your biceps and the muscle on the thumb side of your forearm do much of the work. Your biceps help bend your elbows, and other forearm muscles keep your wrists straight.',
  view: { az: 42, el: 8, dist: 4, at: [0, 0.98, 0.05] },
  views: [['Angle', 42], ['Side', 90], ['Front', 0], ['Back', 180]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Curl', cue: 'Breathe out', seconds: 1.4, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.2, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Start lighter than for a palms-up curl. Secure any loose plates with collars. Take the bar from a rack, or bend your hips and knees to pick it up. Stand tall with your feet hip width apart. Hold the bar in front of your thighs, hands about shoulder width apart, palms facing your thighs, thumbs wrapped around it.'],
    ['Curl', 'Bend your elbows to bring the bar up in front of you, with the backs of your hands leading. Keep your knuckles in line with your forearms and your elbows by your sides. Stop when you can’t curl further without moving your elbows forward or leaning back. Hold briefly.'],
    ['Lower', 'Take about two seconds to lower the bar until your arms are almost straight. After your last rep, set the bar back on its rack, or bend your knees and hips to put it on the floor.'],
  ],
  lookFor: 'From the side, your wrists stay straight and your elbows stay beside your ribs.',
  mistake: 'Using too much weight and letting your wrists bend. Most people need a lighter bar than for a palms-up curl. Keep your knuckles in line with your forearms. Use less weight if your body swings, and stop if you feel pain.',

  pose(d) {
    const girdle: Girdle = [0, -0.008, -0.006];
    const o = { forward: lerp(6.5, 11, d ** 1.5), out: 6, elbow: lerp(161, 40, d), handOut: 3 };
    const { elbow, hand } = armBy(shoulderIn(CHEST, 1, girdle), 1, o);
    const bar = V(0, hand.y, hand.z);
    return standing(both((s) => ({ elbow: V(s * elbow.x, elbow.y, elbow.z), hand: V(s * hand.x, hand.y, hand.z), girdle, front: V(0, 0, 1), over: curling(o) })), { bar });
  },
  gear: (m) => carried(m, [[0.16, 0.035, 0.7], [0.12, 0.03, 0.735]]),
};
