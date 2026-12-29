import { V, both, lerp } from '../figure';
import { CHEST, armBy, curling, pair, shoulderIn, standing, type Girdle } from '../stand';
import type { Lift } from '../lift';

export const lift: Lift = {
  name: 'Dumbbell Hammer Curl',
  title: 'Dumbbell hammer curl',
  main: ['biceps', 'forearms'],
  help: [],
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
    ['Set up', 'Choose two matching light dumbbells. Bend your hips and knees to pick them up. Stand tall with your feet hip width apart. Hold one beside each thigh, palms facing your legs, thumbs pointing forward and wrapped around the handles. Keep your wrists straight, your elbows by your sides and your middle tight.'],
    ['Curl', 'Bend your elbows to bring both dumbbells up toward your shoulders. Keep your palms facing each other the whole way, as if holding two hammers. Stop when you can’t curl further without moving your elbows forward or leaning back. Hold briefly.'],
    ['Lower', 'Take about two seconds to lower the dumbbells until your arms are almost straight. After your last rep, bend your knees and hips to put them down.'],
  ],
  lookFor: 'From the front, both dumbbells rise together, your palms keep facing each other and your elbows stay beside your ribs.',
  mistake: 'Turning your palms up as you curl. Keep the hammer grip the whole way. If you have to swing the weights or move your elbows forward, use less weight. Start light, and stop if you feel pain.',

  pose(d) {
    const girdle: Girdle = [0, -0.008, -0.006];
    return standing(both((s) => {
      const o = { forward: lerp(2, 10, d ** 1.5), out: 10, elbow: lerp(168, 43, d), handOut: lerp(10, -5, d) };
      // The thumb leads the whole way, so the palms go on facing each other.
      return { ...armBy(shoulderIn(CHEST, s, girdle), s, o), girdle, front: V(0, 0, 1), thumb: curling(o), over: V(s, 0, 0) };
    }));
  },
  gear: (m) => pair(m, (p, k) => p.arm[k].thumb!.clone()),
};
