import { V, both, lerp } from '../figure';
import { box, group } from '../gear';
import { legArm, legChair, legSeat, legSitting, levelLeg } from '../sit';
import type { Lift } from '../lift';

const HIP = legSeat(0.56);
const GRIP = V(0.29, 0, 0.1);
const swing = (d: number) => lerp(-4, 80, d);

export const lift: Lift = {
  name: 'Pin Machine Leg Extension',
  title: 'Leg extension',
  main: ['quads'],
  help: [],
  view: { az: 56, el: 12, dist: 3.9, at: [0, 0.68, 0.1] },
  views: [['Angle', 56], ['Side', 270], ['Front', 14], ['Back', 205]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Straighten', cue: 'Breathe out', seconds: 1.4, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.5, from: 1, to: 1, step: 1 },
    { caption: 'Lower', cue: 'Breathe in', seconds: 2.4, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'With the weights resting on their stack, push the pin all the way in at a light weight. Move the back pad until your knees line up with the machine’s hinge. Set the roller low on your shins, just above your ankles. Sit back with your hips against the pad and hold the handles.'],
    ['Straighten', 'Push the roller up by straightening your knees. Keep your hips on the seat and your back on the pad. Stop when your legs are almost straight, without snapping your knees, and hold briefly.'],
    ['Lower', 'Take two to three seconds to lower the roller until your knees are bent about square. Don’t let the weight drop. After your last rep, let the weights rest on their stack before you take your legs out.'],
  ],
  lookFor: 'From the side, your knees stay in line with the machine’s hinge and your hips stay down on the seat.',
  mistake: 'Kicking the weight up or lifting your hips off the seat. Use less weight and move smoothly. Stop if you feel knee pain. Check your setup before trying again with less weight or a shorter, pain-free movement.',

  pose: (d) => ({ ...legSitting(HIP, GRIP), leg: both((s) => levelLeg(HIP, s, swing(d))) }),
  gear(m) {
    const { seat, back, handles, stand } = legChair(m, HIP, GRIP);
    const { arm, col, swing: turn } = legArm(m, HIP, 0.33, 0.083, 0, swing(0));
    stand.add(box(0.27, 0.05, 0.05, m.frame, -0.13, HIP.y - 0.2, HIP.z + 0.3), box(0.03, 0.22, 0.05, m.frame, -0.232, HIP.y - 0.1, HIP.z + 0.34));
    return {
      root: group(seat, back, handles, stand, arm, col.frame, col.cable),
      parts: { seat, 'back pad': back, handles, frame: stand, roller: arm, column: col.frame },
      move(p, _F, eye) { turn(p.leg.R.knee!, p.leg.R.ankle); col.see(eye); },
    };
  },
};
