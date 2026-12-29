import { SphereGeometry } from 'three';
import { LEN, V, both, lerp, rad } from '../figure';
import { box, cyl, group, mesh, put, rod } from '../gear';
import { hipsOver, leanFor, shoulderOver } from '../hinge';
import type { Lift } from '../lift';

const STANCE = { half: 0.264, turnOut: 26 };

export const lift: Lift = {
  name: 'Kettlebell Swing',
  title: 'Kettlebell swing',
  note: 'Shown at about half speed',
  main: ['glutes', 'hamstrings'],
  help: ['lower back', 'abs', 'quads'],
  steady: ['lower back', 'abs'],
  view: { az: 58, el: 9, dist: 3.8, at: [0, 0.86, 0.06] },
  views: [['Angle', 58], ['Side', 90], ['Front', 0], ['Back', 180]],
  ease: false,
  phases: [
    { caption: 'Snap up', cue: 'Breathe out', seconds: 0.72, from: 0, to: 0.64, step: 1 },
    { caption: 'Float', cue: 'Stand tall', seconds: 0.405, from: 0.64, to: 1, step: 1 },
    { caption: 'Float', cue: 'Stand tall', seconds: 0.15, from: 1, to: 1, step: 1 },
    { caption: 'Swing back', cue: 'Breathe in', seconds: 0.625, from: 1, to: 0.5, step: 2 },
    { caption: 'Swing back', cue: 'Hips back', seconds: 0.625, from: 0.5, to: 0, step: 2 },
    { caption: 'Swing back', cue: 'Hips back', seconds: 0.1, from: 0, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Clear the space in front and behind you. Stand a little wider than your shoulders, the bell a step ahead. Push your hips back, soften your knees and grip the handle with both hands, palms facing you, thumbs wrapped. Keep your back flat and your middle tight. Tip the bell toward you and pull it high between your thighs.'],
    ['Snap up', 'Stand up fast by driving your hips forward and squeezing your buttocks. That drive floats the bell up to about chest height. Your arms stay long and just guide it. Finish standing tall.'],
    ['Swing back', 'Let the bell fall. When your arms come close to your body, push your hips back and let it pass high between your thighs. To finish, let it swing back once more, then set it down in front of you with a flat back.'],
  ],
  lookFor: 'From the side, your hips travel back, your shins stay nearly upright and the handle passes high between your thighs. At the top, you stand tall without leaning back. The bell floats up after your hips drive forward.',
  mistake: 'Lifting the bell with your arms, or squatting it up. Your hips and glutes do the work. This demo is slowed down; a real swing is quicker. Start light, and stop if you feel pain.',

  pose(at) {
    // Slow at both ends. The phases run at an even pace, so that the words can change partway.
    const d = (1 - Math.cos(Math.PI * at)) / 2;
    // The hips lead: they are nearly straight before the arms leave the body.
    const hips = 1 - (1 - Math.min(1, d / 0.9)) ** 2;
    const fold = 1 - (0.25 * d + 0.75 * hips * hips * (3 - 2 * hips));
    const { hip, leg } = hipsOver(STANCE, lerp(0.5, -1, fold), lerp(0, 34, fold));
    const girdle: [number, number, number] = [-0.03, -0.01, 0.02];
    const lean = leanFor(hip, lerp(-0.035, 0.175, fold), girdle);
    const sh = shoulderOver(hip, lean, girdle);
    const a = rad(-42 + 124 * d ** 0.8);
    const half = 0.032;
    const reach = Math.sqrt(((LEN.upper + LEN.fore) * 0.998) ** 2 - (sh.x - half) ** 2);
    const way = V(0, -Math.cos(a), Math.sin(a));
    const grip = V(0, sh.y, sh.z).addScaledVector(way, reach);
    const back = V(0, Math.sin(a), Math.cos(a));
    return {
      hip, pelvis: lean, chest: lean, head: lean * 0.6, leg, at: { grip, way: grip.clone().add(way) },
      arm: both((s) => ({ hand: grip.clone().add(V(s * half, 0, 0)), pole: V(-s, 0, 0).addScaledVector(back, -1), girdle, front: back, over: back })),
    };
  },
  gear(m) {
    const loop = rod([V(-0.052, -0.095, 0), V(-0.07, -0.05, 0), V(-0.055, -0.006, 0), V(0, 0, 0), V(0.055, -0.006, 0), V(0.07, -0.05, 0), V(0.052, -0.095, 0)], 0.0155, m.steel);
    const ball = put(mesh(new SphereGeometry(0.088, 32, 24), m.iron), 0, -0.165, 0);
    const bell = group(loop, ball, put(cyl(0.055, 0.02, m.iron), 0, -0.248, 0), put(box(0.09, 0.03, 0.06, m.iron, 0, 0, 0), 0, -0.098, 0));
    return {
      root: group(bell), parts: { kettlebell: bell },
      move(p) { bell.position.copy(p.at!.grip); const w = p.at!.way.clone().sub(p.at!.grip); bell.rotation.x = Math.atan2(-w.z, -w.y); },
    };
  },
};
