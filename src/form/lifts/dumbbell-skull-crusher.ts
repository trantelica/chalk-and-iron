import { V, across, both, lerp, type Pose } from '../figure';
import { FLAT, flatBench, lyingGirdle, lyingLegs, shoulderAt } from '../bench';
import { group } from '../gear';
import { armBy, curling, pair } from '../stand';
import type { Lift } from '../lift';

export const lift: Lift = {
  name: 'Dumbbell Skull Crusher',
  title: 'Dumbbell skull crusher',
  main: ['triceps'],
  help: ['forearms'],
  steady: ['forearms'],
  view: { az: 52, el: 22, dist: 3.85, at: [0, 0.6, -0.2] },
  views: [['Angle', 52], ['Side', 90], ['Head end', 160], ['Foot end', 14]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Arms straight', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.1, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.3, from: 1, to: 1, step: 1 },
    { caption: 'Straighten', cue: 'Breathe out', seconds: 1.4, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Sit on the bench with a light dumbbell on each thigh, then lie back and bring them over your chest. Head, upper back and hips on the bench, feet flat. Straighten your arms above your shoulders, palms facing each other, thumbs around the handles. Tip your arms back a little.'],
    ['Lower', 'Take about two seconds to bend your elbows and lower the dumbbells beside your head, one on each side. Keep them clear of your head and never over your face. Your upper arms stay nearly still. Stop at a comfortable stretch, and hold briefly.'],
    ['Straighten', 'Straighten your arms to bring the dumbbells back up the same way. Keep your upper arms steady and your wrists straight. After your last rep, bring the weights close to your chest. Raise your knees to meet them and sit up with the weights on your thighs, or ask someone to take them.'],
  ],
  lookFor: 'From the side, your upper arms point up and slightly back, and stay nearly still while your elbows bend and straighten.',
  mistake: 'Letting your elbows spread wide or using a weight you can’t control near your head. Go light, and stop a rep or two before you’re worn out. Stop if you feel pain in your elbow.',

  pose(d) {
    const o = { forward: lerp(192, 196, d), out: 3, elbow: lerp(172, 76, d), handOut: lerp(3, 5, d) };
    const arm: Pose['arm'] = both((s) => {
      const a = armBy(shoulderAt(s, FLAT), s, o);
      return { ...a, girdle: lyingGirdle, front: V(0, 1, -1), thumb: across(curling(o), a.elbow, a.hand), over: V(s, 0, 0) };
    });
    return { hip: FLAT.hip.clone(), pelvis: FLAT.pelvis, chest: FLAT.chest, head: FLAT.head, leg: lyingLegs(FLAT), arm };
  },
  gear(m) {
    const bench = flatBench(m);
    const bells = pair(m, (p, k) => p.arm[k].thumb!.clone());
    return { root: group(bench, bells.root), parts: { bench, ...bells.parts }, move: bells.move };
  },
};
