// Faults put into a lesson on purpose for its review (docs/FORM_DEMOS.md
// Section 4). Never part of the app.
import { SIDES, at, pitched, type Pose } from '@/form/figure';
import type { Lesson } from '@/form/lesson';

/** The chest tips further forward, with the bar and the hands. */
function tipped(p: Pose, degrees: number): Pose {
  const P0 = pitched(p.hip, p.pelvis);
  p.pelvis += degrees;
  p.chest += degrees;
  const P1 = pitched(p.hip, p.pelvis);
  const carry = (q: Pose['hip']) => { const v = q.clone().sub(P0.o); return at(P1, v.dot(P0.x), v.dot(P0.y), v.dot(P0.z)); };
  for (const [k] of SIDES) p.arm[k].hand = carry(p.arm[k].hand);
  p.at!.bar = carry(p.at!.bar);
  return p;
}
const steps: Record<string, { step: string; pose(own: (t: number) => Pose, t: number): Pose }> = {
  // The hips shoot up and the chest is left behind.
  'hips-first': { step: 'Stand up', pose: (own, t) => { const x = (Math.min(t, 5.9) % 3.6) - 0.7; return tipped(own(t), x > 0 && x < 1.6 ? 24 * Math.sin((Math.PI * x) / 1.6) : 0); } },
  // Put away with a step still to go: the bar never reaches the uprights.
  'short': { step: 'Put it back', pose: (own, t) => { const p = own(t); if (t > 1.6) { const by = p.hip.clone().set(0, 0, -0.12 * Math.min(1, (t - 1.6) / 0.8)); for (const v of [p.hip, p.at!.bar]) v.add(by); for (const [k] of SIDES) { p.arm[k].hand.add(by); p.leg[k].ankle.add(by); p.leg[k].knee?.add(by); } } return p; } },
  // The hands let go while the bar still hangs in the air above the safety bars.
  'floating': { step: 'If you get stuck', pose: (own, t) => { const p = own(t); const up = 0.05 * Math.min(1, Math.max(0, t - 2.7)); p.at!.bar.y += up; if (!p.at!.free) for (const [k] of SIDES) p.arm[k].hand.y += up; return p; } },
};
/** The steps to film twice: every one a fault can be in, and the one before. */
export const FILMED = (l: Lesson): [number, number] => { const at = Object.values(steps).map((f) => l.steps.findIndex((s) => s.title === f.step)); return [Math.min(...at) - 1, Math.max(...at) + 1]; };
export const FAULTS = Object.keys(steps);
export function spoiled(l: Lesson, fault: string): Lesson {
  const f = steps[fault];
  if (!f) throw new Error(`No fault is called ${fault}`);
  return { ...l, steps: l.steps.map((s) => (s.title === f.step ? { ...s, pose: (t: number) => f.pose(s.pose, t) } : s)) };
}
