import { LEN, V, at, both, chestOf, lerp, type Pose } from '../figure';
import { column } from '../cables';
import { box, cyl, group, put } from '../gear';
import type { Lift } from '../lift';

const HIP = V(0, 0.52, 0);
const LEAN = -2;
const FOOT = V(0.12, 0.43, 0.755);

/** The lifter `d` through the pull, leaning this far, `slide` further forward along the seat. */
export function rowing(d: number, lean = LEAN, slide = 0): Pose {
  const hip = HIP.clone().setZ(slide);
  const C = chestOf(hip, lean);
  const girdle: [number, number, number] = [lerp(0.008, -0.02, d), lerp(-0.005, -0.015, d), lerp(0.045, -0.035, d)];
  const sh = at(C, 0.185 + girdle[0], 0.245 + girdle[1], -0.012 + girdle[2]);
  const half = 0.055;
  const far = V(0, 0.825, 0);
  far.z = sh.z + Math.sqrt(((LEN.upper + LEN.fore) * 0.998) ** 2 - (sh.x - half) ** 2 - (sh.y - far.y) ** 2);
  const near = at(C, 0, 0.03, 0.18);
  const grip = far.clone().lerp(near, d);
  grip.y += 0.012 * Math.sin(Math.PI * d);
  return {
    hip, pelvis: lean, chest: lean, head: 0, at: { handle: grip, stomach: at(C, 0, 0, 0.12) },
    arm: both((s) => ({ hand: grip.clone().add(V(s * half, 0, 0)), pole: V(s * 0.62, -1, -0.5), girdle, front: V(0, 1, 0), thumb: V(0, 1, 0.1), over: V(s, 0, 0) })),
    leg: both((s) => ({ ankle: V(s * FOOT.x, FOOT.y, FOOT.z), pole: V(s * 0.25, 1, 0), toe: V(s * 0.1, 0.95, 0.3).normalize(), sole: V(0, 0.3, -0.95).normalize() })),
  };
}

export const lift: Lift = {
  name: 'Cable Seated Row',
  title: 'Cable seated row',
  note: 'Shown with a close, V-shaped handle, palms facing each other',
  main: ['mid back', 'lats'],
  help: ['rear shoulder', 'biceps'],
  view: { az: 122, el: 14, dist: 3.9, at: [0, 0.72, 0.42] },
  views: [['Angle', 122], ['Side', 90], ['Back', 180], ['Front', 40]],
  ease: true,
  phases: [
    { caption: 'Reach', cue: 'Breathe in', seconds: 0.6, from: 0, to: 0, step: 0 },
    { caption: 'Pull', cue: 'Breathe out', seconds: 1.3, from: 0, to: 1, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 1, to: 1, step: 1 },
    { caption: 'Return', cue: 'Breathe in', seconds: 2.1, from: 1, to: 0, step: 2 },
  ],
  steps: [
    ['Set up', 'Clip on a close-grip handle, often called a V-bar, and check it’s secure. Start light. Sit with both feet flat on the plates. Bend your knees to take the two grips, palms facing each other, thumbs wrapped. Push through your feet to sit back until your arms are long and the weights lift. Keep your knees bent and hips planted.'],
    ['Pull', 'Pull the handle toward your upper stomach, keeping your elbows close to your sides and your wrists in line with your forearms. Let your shoulder blades come together. Stop when your elbows reach your sides or move slightly past them, without leaning back or rolling your shoulders forward. Hold briefly.'],
    ['Return', 'Take about two seconds to reach forward until your arms are nearly straight. Let your shoulder blades slide forward, but keep your back tall and your hips still. After your last rep, bend your knees and move forward under control until the weights rest. Then let go of the handle and stand up.'],
  ],
  lookFor: 'From the side, your back stays upright and almost still. Only your arms and shoulder blades move.',
  mistake: 'Rocking back and forth to move the weight. If you can’t sit still, use less weight. A wide bar held palms down is a common variation, but your elbows go wider, so it isn’t the pull shown here. Start light, and stop if you feel pain.',

  pose: (d) => rowing(d),

  gear(m) {
    const seat = group(box(0.34, 0.075, 0.5, m.pad, 0, 0.4005, -0.03), box(0.07, 0.36, 0.07, m.frame, 0, 0.18, -0.12), box(0.08, 0.06, 1.55, m.frame, 0, 0.03, 0.5), box(0.46, 0.05, 0.07, m.frame, 0, 0.025, -0.24));
    const plates = group();
    for (const s of [1, -1]) {
      const p = box(0.13, 0.3, 0.02, m.iron, s * 0.13, 0.5, 0.8755);
      p.rotation.x = 0.3;
      plates.add(p, box(0.04, 0.42, 0.04, m.frame, s * 0.13, 0.25, 0.935));
    }
    const col = column(m, V(0, 0, 1.38), V(0, 0, -1), 0.86);
    const bars = [1, -1].map((s) => put(cyl(0.015, 0.13, m.steel, 'y', 16), s * 0.055, 0, 0));
    const v = group(...bars, box(0.125, 0.012, 0.014, m.steel, 0, 0.066, 0.012), box(0.125, 0.012, 0.014, m.steel, 0, -0.066, 0.012));
    for (const y of [0.066, -0.066]) { const arm = box(0.014, 0.012, 0.125, m.steel, 0, y * 0.55, 0.07); arm.rotation.x = Math.sign(y) * 0.5; v.add(arm); }
    return {
      root: group(seat, plates, col.frame, col.cable, v),
      parts: { seat, 'foot plates': plates, column: col.frame, cable: col.cable, handle: v },
      move(p) { v.position.copy(p.at!.handle); col.run(p.at!.handle.clone().add(V(0, 0, 0.13)), 0.42); },
    };
  },
};
