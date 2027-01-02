import { V, both, lerp, rad, type Pose } from '../figure';
import { CHEST, armBy, curling, pair, shoulderIn, standing, type Girdle } from '../stand';
import type { Lift } from '../lift';

const GIRDLE: Girdle = [0, -0.008, -0.004];
/** How far the forearms are turned from thumbs-up: palms up, and palms down. */
export const [PALMS_UP, PALMS_DOWN] = [80, -78];

/** Curled this far (0 long arms, 1 the top), the forearms turned this far toward palms up, in degrees. */
export function zottman(curl: number, palms: number): Pose {
  return standing(both((s) => {
    const o = { forward: lerp(11, 15, curl), out: 9, elbow: lerp(164, 52, curl), handOut: lerp(10.2, 1, curl) };
    const a = armBy(shoulderIn(CHEST, s, GIRDLE), s, o);
    const fore = a.hand.clone().sub(a.elbow).normalize();
    const turned = (v: ReturnType<typeof V>) => v.addScaledVector(fore, -v.dot(fore)).normalize().applyAxisAngle(fore, -s * rad(palms));
    return { ...a, girdle: GIRDLE, front: V(0, 0, 1), thumb: turned(curling(o)), over: turned(V(s, 0, 0)) };
  }));
}
/** Up with the palms up (to 0.375), turn (to 0.5), down with the palms down (to 0.875), and turn back. */
export function going(d: number): [curl: number, palms: number] {
  if (d < 0.375) return [d / 0.375, PALMS_UP];
  if (d < 0.5) return [1, lerp(PALMS_UP, PALMS_DOWN, (d - 0.375) * 8)];
  if (d < 0.875) return [1 - (d - 0.5) / 0.375, PALMS_DOWN];
  return [0, lerp(PALMS_DOWN, PALMS_UP, (d - 0.875) * 8)];
}

export const lift: Lift = {
  name: 'Dumbbell Zottman Curl',
  title: 'Dumbbell Zottman curl',
  main: ['biceps', 'forearms'],
  help: [],
  view: { az: 36, el: 8, dist: 3.8, at: [0, 1.0, 0.08] },
  views: [['Angle', 36], ['Side', 90], ['Front', 0], ['Hands', 20, { el: 12, dist: 2.6, at: [0, 1.06, 0.2] }]],
  ease: true,
  round: true,
  phases: [
    { caption: 'Ready', cue: 'Palms forward', seconds: 0.5, from: 0, to: 0, step: 0 },
    { caption: 'Curl', cue: 'Breathe out', seconds: 1.4, from: 0, to: 0.375, step: 1 },
    { caption: 'Turn', cue: 'Palms down', seconds: 1, from: 0.375, to: 0.5, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.7, from: 0.5, to: 0.875, step: 2 },
    { caption: 'Turn', cue: 'Palms forward', seconds: 1, from: 0.875, to: 1, step: 2 },
  ],
  steps: [
    ['Set up', 'Choose two light dumbbells, lighter than you curl, because lowering them palms down is harder. Bend your hips and knees to pick them up. Stand tall, feet hip width apart, middle tight. Hold them in front of your thighs, palms forward, thumbs wrapped around. Keep your elbows by your sides and your wrists straight.'],
    ['Curl and turn', 'Keep your palms up and curl both dumbbells toward your shoulders. Stop before your elbows drift forward. Stay there and take about a second to turn your hands over, thumbs passing the top, until your palms face down. Your elbows stay still.'],
    ['Lower and turn', 'Take two to three seconds to lower the dumbbells with your palms still down and your wrists straight, until your arms are almost straight. Then turn your palms forward again for the next rep. After your last rep, bend your knees and hips to put them down.'],
  ],
  lookFor: 'From the front, your palms face up on the way up and down on the way down. They turn only at the top and the bottom.',
  mistake: 'Turning the dumbbells while they travel, or letting your wrists bend as you lower. Stop at the top, turn, then lower. If your wrists give way, use lighter dumbbells. Stop if you feel pain in your wrist or elbow.',
  pose: (d) => zottman(...going(d)),
  gear: (m) => pair(m, (p, k) => p.arm[k].thumb!.clone(), 1, true),
};
