import { LEN, V, both, lerp, rad, type Arm, type Leg, type Pose, type Side } from '../figure';
import { box, group } from '../gear';
import type { Lift } from '../lift';

/** Lying on the back, head toward -z: the height of the hips, and the lean of each part. */
export const LIE = { hip: V(0, 0.157, 0), pelvis: -93.5, chest: -89.5, head: -99 };
/** The shoulder joints, and the hip joints, of a body lying like that. */
export interface Limbs { /** How far an arm has gone overhead from straight up, and a thigh down from straight up, in degrees. */ arm: number; thigh: number; /** The bend at the knee, 0 straight. */ knee: number; /** How far the foot is turned from the line of the shin; left out: as it rests with nothing under it. */ foot?: number }
export const HOME: Limbs = { arm: 0, thigh: 0, knee: 90 };
export const OUT: Limbs = { arm: 74, thigh: 82, knee: 7 };
export const toward = (a: Limbs, b: Limbs, u: number): Limbs => ({ arm: lerp(a.arm, b.arm, u), thigh: lerp(a.thigh, b.thigh, u), knee: lerp(a.knee, b.knee, u), foot: lerp(a.foot ?? 72, b.foot ?? 72, u) });

/** Lying with each arm and leg where its side says. `arch` lifts the lower back, for the lesson's mistake. */
export function lying(limbs: Record<Side, Limbs>, arch = 0): Pose {
  const pelvis = LIE.pelvis + 20 * arch;
  const chest = LIE.chest - 11 * arch;
  const hip = LIE.hip.clone().add(V(0, 0.004 * arch, 0));
  const legOf = (s: number, l: Limbs): Leg => {
    const a = rad(l.thigh);
    const knee = V(s * 0.09, hip.y + LEN.thigh * Math.cos(a), hip.z + LEN.thigh * Math.sin(a));
    const b = a + rad(l.knee);
    const shin = V(0, Math.cos(b), Math.sin(b));
    // The foot rests as it does when nothing is under it: toes a little pointed.
    const c = b - rad(l.foot ?? 72);
    return { knee, ankle: knee.clone().addScaledVector(shin, LEN.shin), toe: V(0, Math.cos(c), Math.sin(c)), sole: V(0, Math.sin(c), -Math.cos(c)) };
  };
  const pose: Pose = { hip, pelvis, chest, head: LIE.head - 4 * arch, arm: {} as Record<Side, Arm>, leg: both((s, k) => legOf(s, limbs[k])), at: {} };
  pose.arm = both((s, k) => armOf(pose, s, limbs[k].arm));
  return pose;
}
/** A long arm with an open hand, palm facing in, this far overhead from straight up. */
export function armOf(p: Pick<Pose, 'pelvis' | 'chest' | 'hip'>, s: number, over: number): Arm {
  const up = (o: number) => V(0, Math.cos(rad(o)), Math.sin(rad(o)));
  const C0 = p.hip.clone().addScaledVector(up(p.pelvis), 0.22).addScaledVector(up(p.pelvis + 90), -0.01);
  const girdle: [number, number, number] = [0, lerp(0, 0.03, over / 90), lerp(0.006, 0, over / 90)];
  const sh = C0.addScaledVector(up(p.chest), 0.245 + girdle[1]).addScaledVector(up(p.chest + 90), -0.012 + girdle[2]).setX(s * 0.185);
  const way = V(0, Math.cos(rad(over)), -Math.sin(rad(over)));
  return { hand: sh.addScaledVector(way, 0.546), pole: V(s, -0.3 * Math.sin(rad(over)), 0.5), girdle, front: V(s * 0.2, 0, -1), flat: true, open: { fingers: way, back: V(s, 0, 0) } };
}

/** Out and back with the left arm and right leg (0 to 0.5), then the right arm and left leg (0.5 to 1). */
export function reaching(d: number): Pose {
  const u = 1 - Math.abs(1 - ((d % 0.5) * 4));
  const [out, still] = [toward(HOME, OUT, u), HOME];
  const first = d < 0.5;
  const pick = (arm: Limbs, leg: Limbs): Limbs => ({ arm: arm.arm, thigh: leg.thigh, knee: leg.knee });
  return lying({ L: first ? pick(out, still) : pick(still, out), R: first ? pick(still, out) : pick(out, still) });
}

export const lift: Lift = {
  name: 'Bodyweight Dead Bug',
  title: 'Dead bug',
  main: ['abs'],
  help: ['obliques', 'quads', 'front shoulder'],
  steady: ['obliques'],
  mapNote: 'The deep muscles around your waist, under the ones shown, work hard here too. They keep your back still while your arms and legs move.',
  view: { az: 62, el: 20, dist: 3.9, at: [0, 0.3, -0.05] },
  views: [['Angle', 62], ['Side', 90, { dist: 4.4 }], ['Other side', 270, { dist: 4.4 }], ['Above', 40, { el: 62 }]],
  ease: true,
  round: true,
  phases: [
    { caption: 'Ready', cue: 'Breathe in', seconds: 0.7, from: 0, to: 0, step: 0 },
    { caption: 'Reach', cue: 'Breathe out', seconds: 2.3, from: 0, to: 0.25, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 0.25, to: 0.25, step: 1 },
    { caption: 'Return', cue: 'Breathe in', seconds: 1.7, from: 0.25, to: 0.5, step: 2 },
    { caption: 'Other side', cue: 'Breathe out', seconds: 2.3, from: 0.5, to: 0.75, step: 1 },
    { caption: 'Hold', cue: 'Keep breathing', seconds: 0.4, from: 0.75, to: 0.75, step: 1 },
    { caption: 'Return', cue: 'Breathe in', seconds: 1.7, from: 0.75, to: 1, step: 2 },
  ],
  steps: [
    ['Set up', 'Lie on your back on a mat, head down and neck relaxed. Point both arms straight up over your shoulders, palms facing each other. Bring your knees up over your hips, one at a time, shins level with the floor. Tighten your middle until your lower back rests gently on the mat.'],
    ['Reach', 'Take about two seconds to lower one arm back past your head and straighten the opposite leg, both at once. Your other arm and leg stay where they are. Stop with your heel and hand a little above the floor, or sooner, before your lower back lifts off the mat. Hold briefly.'],
    ['Return', 'Bring that arm and leg back together until your arm points straight up and your knee is over your hip. Settle, then do the other side. After your last rep, put your feet down one at a time and roll onto your side to sit up.'],
  ],
  lookFor: 'From the side, your lower back stays on the mat and your ribs stay down. Only one arm and the opposite leg move at a time.',
  mistake: 'Reaching so far that your lower back arches off the mat. Reach less, or keep your knee bent and just tap your heel on the floor. Slow is harder and better than fast. Stop if you feel pain in your back.',
  pose: reaching,
  gear(m) { const mat = box(0.72, 0.008, 2, m.pad, 0, 0, 0.02); return { root: group(mat), parts: { mat }, move() {} }; },
};
