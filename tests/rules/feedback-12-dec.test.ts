// Nate's feedback of 12 December 2026: a set added after the last one gets its rest.
import { describe, expect, it } from 'vitest';
import { addSetToBlock, logSet, pauseSession, startExercise, startSession, type PlanItem, type Session } from '@/rules/session';

const item = (name: string, over: Partial<PlanItem> = {}): PlanItem => ({
  exerciseId: name, name, muscle: 'm', equipment: 'e', unit: 'lb', assisted: false, loadCount: 1,
  work: 45, rest: 90, sets: 2, reps: 8, alternates: [], ...over,
});
const noSeed = (_: string, sets: number) => Array.from({ length: sets }, () => null);
const T = 1_000_000;
const log = (s: Session, now: number) => logSet(s, { lb: 50, enteredValue: 50, enteredUnit: 'lb', reps: 8 }, {}, now).session;
/** Both planned sets logged; the last at T + 200 s, so no rest is running. */
const done = (over: Partial<PlanItem> = {}) => {
  let s = startExercise(startSession('x', 'd', [item('A', over), item('B')], {}, T, noSeed), T);
  s = log(s, T + 100_000);
  s = log(s, T + 200_000);
  return s;
};

describe('+ Set after the last set', () => {
  it('starts the rest counted from when the last set was logged', () => {
    const s0 = done();
    expect(s0.restEndsAt).toBeNull();
    const s = addSetToBlock(s0, s0.curBlock, T + 230_000);
    expect(s.restEndsAt).toBe(T + 200_000 + 90_000);
    expect(s.restTotal).toBe(90);
  });

  it('gives no rest once the rest time has already passed', () => {
    const s0 = done();
    expect(addSetToBlock(s0, s0.curBlock, T + 300_000).restEndsAt).toBeNull();
  });

  it('gives no rest when the exercise has no rest, or the workout is paused', () => {
    const s0 = done({ rest: 0 });
    expect(addSetToBlock(s0, s0.curBlock, T + 210_000).restEndsAt).toBeNull();
    const p = pauseSession(done(), T + 205_000);
    expect(addSetToBlock(p, p.curBlock, T + 210_000).restEndsAt).toBeNull();
  });

  it('leaves a rest already running alone when a set is added before the last one', () => {
    let s = startExercise(startSession('x', 'd', [item('A')], {}, T, noSeed), T);
    s = log(s, T + 100_000);
    const ends = s.restEndsAt;
    expect(ends).toBe(T + 190_000);
    expect(addSetToBlock(s, s.curBlock, T + 120_000).restEndsAt).toBe(ends);
  });
});
