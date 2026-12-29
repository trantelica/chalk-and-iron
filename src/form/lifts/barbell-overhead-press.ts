import { LEN, V, both, lerp } from '../figure';
import { CHEST, carried, shoulderIn, standing, type Girdle } from '../stand';
import type { Lift } from '../lift';

const HALF = 0.285;

export const lift: Lift = {
  name: 'Barbell Overhead Press',
  title: 'Barbell overhead press',
  note: 'Protect your lower back: don’t lean back to press',
  main: ['front shoulder', 'triceps'],
  help: ['side shoulder', 'traps', 'abs'],
  steady: ['abs'],
  view: { az: 40, el: 8, dist: 4.75, at: [0, 1.17, 0] },
  views: [['Angle', 40], ['Side', 90], ['Front', 0], ['Back', 180]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in, tighten your middle', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Press', cue: 'Breathe out, ribs down', seconds: 1.5, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.1, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Set both hooks just below shoulder height. Face the rack. Grip the bar a little wider than your shoulders, palms forward, thumbs wrapped. Get under it with the bar at your front shoulders, elbows slightly forward. Tighten your middle and buttocks. Stand up, step back clear of the hooks and plant your feet hip width apart.'],
    ['Press', 'Tighten your middle and buttocks. Keep your ribs over your hips and the natural curve in your lower back. Don’t lean back or arch more. Keep your knees still. Move your head back slightly to clear the bar, then forward as it passes. Finish with your arms straight and the bar over the middle of your feet. Hold briefly.'],
    ['Lower', 'Move your head back a little as the bar comes down. Take about two seconds to lower it to the front of your shoulders. After your last rep, walk forward until the bar touches the rack. Lower it onto both hooks and make sure it’s secure before you let go.'],
  ],
  lookFor: 'From the side, your ribs stay over your hips and your lower back never arches more than when you stand tall. The bar finishes above your shoulders and the middle of your feet.',
  mistake: 'Leaning back to push the bar up. It bends your lower back under the weight and can strain it. If you can’t press without leaning back, return the bar to both hooks and use less weight. If your back hurts now, or has been injured, ask a doctor or physical therapist before you try this lift. Stop if you feel pain.',

  pose(d) {
    const girdle: Girdle = [lerp(0, -0.012, d), lerp(-0.004, 0.032, d), lerp(0.012, 0.014, d)];
    const sh = shoulderIn(CHEST, 1, girdle);
    const top = sh.y + Math.sqrt(((LEN.upper + LEN.fore) * 0.9985) ** 2 - (HALF - sh.x) ** 2 - (0.015 - sh.z) ** 2);
    // Up past the face first, then back over the shoulders.
    const over = Math.max(0, Math.min(1, (d - 0.55) / 0.45));
    const bar = V(0, lerp(1.398, top, d), lerp(0.1, 0.015, over * over * (3 - 2 * over)) + 0.028 * Math.sin(Math.PI * Math.min(1, d / 0.9)) ** 2);
    const nod = Math.sin(Math.PI * Math.min(1, d / 0.75));
    return standing(both((s) => ({
      hand: bar.clone().add(V(s * HALF, 0, 0)), pole: V(s * lerp(0.3, 0.7, Math.min(1, 2 * d)), -1, lerp(0.4, 0.8, Math.min(1, 2 * d))), girdle, front: V(0, 0.3, -1), over: V(0, 0, -1),
    })), { bar, shoulders: sh.clone().setX(0) }, lerp(-3, 2, d) - 9 * Math.max(0, nod));
  },
  gear: (m) => carried(m),
};
