import { LEN, V, across, both, lerp, rad, type Frame, type Pose } from '../figure';
import { CHEST, pair, shoulderIn, standing, type Girdle } from '../stand';
import type { Lift } from '../lift';

const FRONT = 18;

/** The arms at this point of the rep, for a chest here. */
export function raised(C: Frame, d: number): Pose['arm'] {
  const girdle: Girdle = [lerp(0, -0.012, d), lerp(-0.012, 0.012, d), 0];
  return both((s) => {
    const sh = shoulderIn(C, s, girdle);
    const way = (up: number, front: number) => V(s * Math.sin(rad(up)) * Math.cos(rad(front)), -Math.cos(rad(up)), Math.sin(rad(up)) * Math.sin(rad(front)));
    const up = lerp(16, 86, d);
    const elbow = sh.clone().addScaledVector(way(up, lerp(4, FRONT, d)), LEN.upper);
    const hand = elbow.clone().addScaledVector(way(lerp(9, 85, d), 0).addScaledVector(V(0, 0, 1), lerp(0.2, 0.52, d)).normalize(), LEN.fore);
    return { elbow, hand, girdle, front: V(0, 0, 1), thumb: across(V(0, 0, 1), elbow, hand), over: V(s * Math.cos(rad(up)), Math.sin(rad(up)), 0) };
  });
}

export const lift: Lift = {
  name: 'Dumbbell Lateral Raise',
  title: 'Dumbbell lateral raise',
  main: ['side shoulder'],
  help: ['front shoulder', 'traps'],
  view: { az: 28, el: 8, dist: 4.2, at: [0, 1, 0] },
  views: [['Angle', 28], ['Front', 0], ['Side', 90], ['Back', 180]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Raise', cue: 'Breathe out', seconds: 1.4, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.2, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Bend your hips and knees to pick up two light dumbbells. Stand tall with your feet about hip width apart. Hold the weights at your sides, palms facing your legs, thumbs wrapped around the handles. Bend your elbows slightly and keep that bend. Relax your neck and tighten your middle.'],
    ['Raise', 'Raise both arms out to the sides and slightly in front of you. Let your elbows and hands rise together. Keep your thumbs level with your little fingers, or slightly higher. Stop when your elbows reach about shoulder height, or sooner if that’s more comfortable. Hold briefly.'],
    ['Lower', 'Take about two seconds to lower the dumbbells back to your sides. Don’t let them drop or rest against your legs. After your last rep, bend your knees and hips to put them down.'],
  ],
  lookFor: 'From the front, your elbows and hands rise together, elbows level with your hands or slightly higher. Your body stays still and your neck stays relaxed. Let your shoulder blades move naturally as your arms rise.',
  mistake: 'Swinging your body or shrugging to lift the weights. If you can’t stand still, use less weight. Light dumbbells are normal for this lift. Stop if you feel pain.',

  pose(d) {
    return standing(raised(CHEST, d));
  },
  gear: (m) => pair(m, (p, k) => p.arm[k].thumb!.clone()),
};
