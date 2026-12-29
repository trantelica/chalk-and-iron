import { V, both, lerp } from '../figure';
import { CHEST, armBy, carried, curling, shoulderIn, standing, type Girdle } from '../stand';
import type { Lift } from '../lift';

export const lift: Lift = {
  name: 'Barbell Curl',
  title: 'Barbell curl',
  main: ['biceps'],
  help: ['forearms'],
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
    ['Set up', 'Start light. Secure any loose plates with collars. Take the bar from a rack, or bend your hips and knees to pick it up. Stand tall with your feet hip width apart. Hold the bar in front of your thighs, hands about shoulder width apart, palms forward, thumbs wrapped around it. Keep your elbows by your sides and your middle tight.'],
    ['Curl', 'Bend your elbows to curl the bar toward your shoulders. Keep your upper arms almost still and your wrists straight. Stop when you can’t curl further without moving your elbows forward or leaning back. Hold briefly.'],
    ['Lower', 'Take about two seconds to lower the bar until your arms are almost straight. After your last rep, set the bar back on its rack, or bend your knees and hips to put it on the floor.'],
  ],
  lookFor: 'From the side, your body stays still and your elbows stay beside your ribs.',
  mistake: 'Leaning back or swinging the bar up. If your body has to help, use less weight. Start light, with a weight you can control, and stop if you feel pain.',

  pose(d) {
    const girdle: Girdle = [0, -0.008, -0.006];
    const o = { forward: lerp(6.5, 11, d ** 1.5), out: 6, elbow: lerp(161, 36, d), handOut: 2 };
    const { elbow, hand } = armBy(shoulderIn(CHEST, 1, girdle), 1, o);
    const bar = V(0, hand.y, hand.z);
    return standing(both((s) => ({ elbow: V(s * elbow.x, elbow.y, elbow.z), hand: V(s * hand.x, hand.y, hand.z), girdle, front: V(0, 0, 1), over: curling(o).negate() })), { bar });
  },
  gear: (m) => carried(m, [[0.16, 0.035, 0.7], [0.12, 0.03, 0.735]]),
};
