import { V, both, lerp } from '../figure';
import { box, cyl, group, put } from '../gear';
import { legArm, legChair, legSeat, legSitting, levelLeg } from '../sit';
import type { Lift } from '../lift';

const HIP = legSeat(0.6);
const GRIP = V(0.29, 0, 0.1);
const swing = (d: number) => lerp(76, -6, d);

export const lift: Lift = {
  name: 'Pin Machine Seated Leg Curl',
  title: 'Seated leg curl',
  main: ['hamstrings'],
  help: ['calves'],
  view: { az: 56, el: 12, dist: 3.9, at: [0, 0.7, 0.1] },
  views: [['Angle', 56], ['Side', 270], ['Front', 14], ['Back', 205]],
  ease: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Curl', cue: 'Breathe out', seconds: 1.4, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.5, from: 1, to: 1, step: 1 },
    { caption: 'Return', cue: 'Breathe in', seconds: 2.4, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'With the weights resting, push the pin all the way in at a light weight. Adjust the back pad so your knees line up with the hinge. Set the roller behind your lower calves and start with your legs almost straight, without forcing a stretch. Secure the thigh pad snugly above your knees. Sit back and hold the handles.'],
    ['Curl', 'Pull the roller down and back by bending your knees. Keep your hips and back against the pads. Stop when your knees are bent about square or a little more, and hold briefly.'],
    ['Return', 'Take two to three seconds to let the roller come back up until your legs are almost straight. Don’t let the weight snap them straight. After your last rep, let the weights rest on their stack before you lift the thigh pad and get out.'],
  ],
  lookFor: 'From the side, your thighs stay still under the pad while your lower legs swing smoothly down and back.',
  mistake: 'Letting your hips slide forward or your back arch to pull the weight. Sit back, use less weight and move smoothly. Stop if you feel pain behind your knee or in your thigh.',

  pose: (d) => ({ ...legSitting(HIP, GRIP), leg: both((s) => levelLeg(HIP, s, swing(d))) }),
  gear(m) {
    const { seat, back, handles, stand } = legChair(m, HIP, GRIP);
    const { arm, col, swing: turn } = legArm(m, HIP, 0.31, -0.091, 180, swing(0));
    stand.add(box(0.27, 0.05, 0.05, m.frame, -0.13, HIP.y - 0.2, HIP.z + 0.22), box(0.03, 0.05, 0.12, m.frame, -0.232, HIP.y - 0.2, HIP.z + 0.27), box(0.03, 0.4, 0.05, m.frame, -0.232, HIP.y - 0.02, HIP.z + 0.31));
    const thighPad = group(put(cyl(0.045, 0.4, m.pad, 'x', 24), 0, HIP.y + 0.124, HIP.z + 0.31), put(cyl(0.014, 0.46, m.steel, 'x', 12), -0.01, HIP.y + 0.124, HIP.z + 0.31));
    return {
      root: group(seat, back, handles, stand, thighPad, arm, col.frame, col.cable),
      parts: { seat, 'back pad': back, handles, frame: stand, 'thigh pad': thighPad, roller: arm, column: col.frame },
      move(p, _F, eye) { turn(p.leg.R.knee!, p.leg.R.ankle); col.see(eye); },
    };
  },
};
