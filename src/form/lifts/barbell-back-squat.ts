import { LEN, SIDES, V, at, both, lerp, pitched, rad, toeDir, type Leg, type Side } from '../figure';
import { barbell, group } from '../gear';
import type { Lift } from '../lift';

export const lift: Lift = {
  name: 'Barbell Back Squat',
  title: 'Barbell back squat',
  note: 'Squat inside a rack, with its safety bars just below the lowest point the bar reaches.',
  main: ['quads', 'glutes'],
  help: ['adductors', 'lower back'],
  steady: ['lower back'],
  view: { az: 48, el: 9, dist: 3.5, at: [0, 0.86, 0] },
  views: [['Angle', 48], ['Side', 90], ['Front', 0], ['Back', 180]],
  ease: true,
  phases: [
    { caption: 'Brace', cue: 'Breathe in', seconds: 0.8, from: 0, to: 0, step: 0 },
    { caption: 'Lower', cue: 'Keep your middle tight', seconds: 2.2, from: 0, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Keep your middle tight', seconds: 0.25, from: 1, to: 1, step: 1 },
    { caption: 'Stand up', cue: 'Breathe out', seconds: 1.4, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Rest the bar on the muscle across the top of your back, below the base of your neck. Grip it evenly, outside your shoulders, and tighten your upper back. Stand with your feet about shoulder width, toes turned out a little. Take a breath and tighten your middle, as if you’re about to be bumped.'],
    ['Lower', 'Keep your middle tight as you bend your hips and knees together. Sit down between your heels. Stop when your thighs are about level with the floor, or sooner if your back starts to round.'],
    ['Stand up', 'Push the floor away with your whole foot. Your hips and chest rise together. Breathe out steadily, keeping your middle tight. Finish standing tall.'],
  ],
  lookFor: 'Your whole foot stays planted. From the side, the bar stays over the middle of your feet.',
  mistake: 'Knees caving inward. Keep them pointing the same way as your toes. If they still cave, use less weight.',

  pose(d) {
    const lean = rad(lerp(4.5, 36, Math.pow(d, 0.74)));
    const back = rad(lerp(-4.5, 91.5, Math.pow(d, 0.8)));
    const leg = {} as Record<Side, Leg>;
    let hipZ = 0;
    let hipY = 0;
    for (const [k, s] of SIDES) {
      const ankle = V(s * 0.175, 0.08, 0);
      const toe = toeDir(s, 24);
      // Straight legs run hip to ankle; as they bend, the knees follow the toes.
      const shin = toe.clone().multiplyScalar(Math.sin(lean)).add(V(-s * 0.1 * (1 - d) ** 2, Math.cos(lean), 0)).normalize();
      const knee = ankle.clone().add(shin.multiplyScalar(LEN.shin));
      const dx = knee.x - s * 0.09;
      const L = Math.sqrt(LEN.thigh ** 2 - dx * dx);
      hipY = knee.y + L * Math.cos(back);
      hipZ = knee.z - L * Math.sin(back);
      leg[k] = { ankle, knee, toe };
    }
    // Lean just enough to keep the bar over the middle of the foot.
    const up = 0.485;
    const behind = 0.092;
    const foot = 0.055;
    const pitch = ((Math.asin((foot - hipZ) / Math.hypot(up, behind)) + Math.atan(behind / up)) * 180) / Math.PI;
    const hip = V(0, hipY, hipZ);
    const P = pitched(hip, pitch);
    const bar = at(P, 0, up, -behind);
    return {
      hip, pelvis: pitch, chest: pitch, head: pitch * 0.4, leg, at: { bar },
      arm: both((s) => ({ hand: bar.clone().add(V(s * 0.37, 0, 0)), pole: at(P, 0, -1, -0.35).sub(hip), girdle: [-0.005, 0, -0.012], front: V(0, 1, 0.4), over: V(0, 0.3, -1) })),
    };
  },

  gear(m) {
    const bar = barbell(m);
    return {
      root: group(bar.root),
      parts: { bar: bar.root },
      move(p, _F, eye) { bar.root.position.copy(p.at!.bar); bar.see(eye); },
    };
  },
};
