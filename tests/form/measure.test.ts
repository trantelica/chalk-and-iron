// The measuring checks (docs/FORM_DEMOS.md gate 3) must catch a bad drawing.
// Each test plants one fault in a good lift.
import { describe, expect, it } from 'vitest';
import type { Arm, Pose } from '@/form/figure';
import type { Gear } from '@/form/gear';
import type { Lift } from '@/form/lift';
import { momentAt, repSeconds } from '@/form/lift';
import { DEMOS, type Slug } from '@/form/lifts';
import { measure } from './measure';
import { loadRecord, measuredProblems, recipeProblems, type LiftRecord } from './record';

async function planted(slug: Slug, change: (p: Pose, depth: number) => void, spoil?: (g: Gear, depth: number) => void): Promise<string> {
  const { lift } = await DEMOS[slug].load();
  let depth = 0;
  const bad: Lift = {
    ...lift, pose: (d) => { depth = d; const p = lift.pose(d); change(p, d); return p; },
    gear: (m) => { const g = lift.gear(m); return { ...g, move: (p, F, eye) => { g.move(p, F, eye); spoil?.(g, depth); } }; },
  };
  return measuredProblems(measure(bad), (loadRecord(slug) as LiftRecord).brief).join('\n');
}
const arms = (p: Pose, f: (a: Arm) => void) => { f(p.arm.L); f(p.arm.R); };

describe('a planted fault is caught', () => {
  it('a hand out of reach', async () => expect(await planted('cable-lat-pulldown', (p, d) => { if (d < 0.1) arms(p, (a) => { a.hand.y += 0.05; }); })).toMatch(/limb length/));
  it('a dumbbell through the thigh', async () => expect(await planted('dumbbell-one-arm-row', (p, d) => { p.at!.dumbbell.x += 0.12 * d; })).toMatch(/dumbbell goes .* into the quads/));
  it('a foot on backwards, as the sample row had', async () => expect(await planted('dumbbell-one-arm-row', (p) => { p.leg.L.toe.set(0, -0.12, -1).normalize(); p.leg.L.sole!.set(0, 1, -0.12).normalize(); })).toMatch(/toes pointed/));
  it('a squat that stops short of standing', async () => expect(await planted('barbell-back-squat', (p, d) => { if (d < 0.05) { p.hip.y -= 0.05; p.leg.L.knee = p.leg.R.knee = undefined; } })).toMatch(/Stands up fully/));
  it('a bar that drifts forward', async () => expect(await planted('barbell-back-squat', (p, d) => { p.at!.bar.z += 0.04 * d; })).toMatch(/bar.z: .* is over 7.5/));
  it('a jerk halfway', async () => expect(await planted('barbell-back-squat', (p, d) => { if (d > 0.5 && d < 0.52) p.hip.y += 0.03; })).toMatch(/sudden jumps/));
  it('a sliding foot', async () => expect(await planted('barbell-back-squat', (p, d) => { p.leg.R.ankle.x -= 0.03 * d; })).toMatch(/feet planted/));
  // Nate found these two in lifts that had passed (29 Dec 2026): a grip that turned over partway, and dumbbells that twisted in the hands.
  it('a grip that turns over halfway', async () => expect(await planted('barbell-curl', (p, d) => { if (d > 0.5) arms(p, (a) => { a.over!.negate(); }); })).toMatch(/sudden turn/));
  it('a dumbbell that twists in the hand', async () => expect(await planted('dumbbell-hammer-curl', () => {}, (g, d) => { g.parts['left dumbbell'].rotateX(1.2 * d); })).toMatch(/handle turning in the hand/));
  it('a handle at a slant through the fist', async () => expect(await planted('pin-machine-standing-calf-raise', () => {}, (g) => { g.parts.handles.children[0].quaternion.identity(); })).toMatch(/handle across the fist/));
  it('a hand closed on nothing', async () => expect(await planted('pin-machine-standing-calf-raise', () => {}, (g) => { g.parts.handles.position.y -= 0.3; })).toMatch(/empty hands/));
  it('a bar that leaves the hands', async () => expect(await planted('barbell-curl', (p, d) => { p.at!.bar.y += 0.03 * d; })).toMatch(/handle leaves the hand/));
  // The thumbs of the barbell curl, found by Nate, and of the kneeling crunch: each arm had carried the other one's hand.
  it("the other arm's hand", async () => expect(await planted('cable-kneeling-crunch', (p) => arms(p, (a) => { a.thumb!.negate(); }))).toMatch(/each arm's own hand/));
  it('a rounding back', async () => expect(await planted('barbell-back-squat', (p, d) => { p.chest += 15 * d; })).toMatch(/spineBend/));
});

it('a recipe that cannot loop, or has a missing step, is caught', async () => {
  const { lift } = await DEMOS['barbell-back-squat'].load();
  expect(recipeProblems(lift)).toEqual([]);
  expect(recipeProblems({ ...lift, phases: lift.phases.slice(0, 3) }).join()).toContain('the next starts at 0');
  expect(recipeProblems({ ...lift, steps: lift.steps.slice(0, 2) }).join()).toContain('step that is not there');
  expect(recipeProblems({ ...lift, mistake: 'Hold your breath.' }).join()).toContain('hold their breath');
});

it('the clock runs through every phase and starts again', async () => {
  const { lift } = await DEMOS['barbell-back-squat'].load();
  expect(repSeconds(lift)).toBeCloseTo(4.65);
  expect(momentAt(lift, 0)).toEqual({ phase: 0, depth: 0 });
  expect(momentAt(lift, 1.9).depth).toBeCloseTo(0.5);
  expect(momentAt(lift, 3.1)).toEqual({ phase: 2, depth: 1 });
  expect(momentAt(lift, 4.65 + 1.9).depth).toBeCloseTo(0.5);
});
