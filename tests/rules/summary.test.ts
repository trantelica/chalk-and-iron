// The finished-workout summary (spec Section 6, "The workout is finished"):
// which one shows, what a workout amounts to, and what it earned.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { finishSession, logCardio, logSet, reopenSession, startExercise, startSession, type History, type PlanItem, type Session } from '@/rules/session';
import {
  SCENES, amountText, buildSummary, fold, headline, lastLine, pickScene, recordText, rememberSummary, setText, shortName, skinOf, smallPrint, spread, summaryFacts, wins,
  type SceneId, type SummaryMemory,
} from '@/rules/summary';
import type { Skin } from '@/rules/look';

const item = (name: string, over: Partial<PlanItem> = {}): PlanItem => ({
  exerciseId: name, name, muscle: 'Chest', equipment: 'cable', unit: 'lb', assisted: false, loadCount: 1,
  work: 45, rest: 60, sets: 2, reps: 8, alternates: [], ...over,
});
const T0 = 1_000_000_000;
const MIN = 60_000;

/** Runs a whole workout: each number pair is one logged set, a minute apart. */
function workout(plan: PlanItem[], sets: Record<string, [number | null, number][]>, h: History = {}): Session {
  let s = startSession('Push', '2026-12-24', plan, T0, (_id, n) => Array.from({ length: n }, () => null));
  let t = T0;
  for (const p of plan) {
    const key = Object.values(s.exercises).find((e) => e.exerciseId === p.exerciseId)!.key;
    for (const [lb, reps] of sets[p.exerciseId] ?? []) {
      t += MIN;
      const b = s.blocks.find((x) => x.members.includes(key))!;
      s = startExercise({ ...s, curBlock: b.id, curMember: key }, t);
      s = p.cardio ? logCardio(s, { seconds: lb!, distance: reps || null, distanceUnit: reps ? 'mi' : null, calories: null }, h, t).session
        : logSet(s, { lb, enteredValue: lb ?? 0, enteredUnit: p.unit, reps }, h, t).session;
    }
  }
  return finishSession(s, t + MIN);
}
const past = (id: string, sets: [number | null, number][]): History => ({ [id]: [{ day: '2026-12-17', sessionId: 'old', sets: sets.map(([lb, reps]) => ({ lb, reps, type: 'working' })) }] });
const summary = (s: Session, h: History = {}) => buildSummary(s, summaryFacts(s, h));

describe('which summary shows', () => {
  it('every skin has its own three, and no summary belongs to two skins', () => {
    const all = Object.values(SCENES).flat();
    expect(Object.values(SCENES).map((x) => x.length)).toEqual([3, 3, 3]);
    expect(new Set(all).size).toBe(9);
  });

  it('is picked at random from the skin being worn, never the same twice in a row, and all three turn up', () => {
    for (const skin of ['chalk', 'arcade', 'liquid'] as Skin[]) {
      let last: SceneId | null = null;
      const seen = new Set<SceneId>();
      for (let i = 0; i < 200; i++) {
        const id: SceneId = pickScene(skin, last);
        expect(SCENES[skin]).toContain(id);
        expect(id).not.toBe(last);
        seen.add(id);
        last = id;
      }
      expect(seen.size).toBe(3);
    }
  });

  it('stays the same for one finish, and changes for the next', () => {
    const h = past('Bench', [[100, 8]]);
    const s = workout([item('Bench')], { Bench: [[110, 8], [110, 8]] }, h);
    const first = rememberSummary(s, 'arcade', null, h);
    // Opened again later, when the account's history already holds this workout.
    const later: History = { Bench: [...h.Bench, { day: '2026-12-24', sessionId: s.id, sets: [{ lb: 110, reps: 8, type: 'working' }] }] };
    expect(rememberSummary(s, 'arcade', first, later)).toBe(first);
    // Another skin has its own pick, with the same numbers.
    const other = rememberSummary(s, 'liquid', first, later);
    expect(SCENES.liquid).toContain(other.scene.liquid);
    expect(other.scene.arcade).toBe(first.scene.arcade);
    expect(other.facts).toBe(first.facts);
    // Reopened and finished again is a new finish.
    const again = finishSession(reopenSession(s, s.endedAt! + MIN), s.endedAt! + 5 * MIN);
    let m: SummaryMemory = first;
    m = rememberSummary(again, 'arcade', m, h);
    expect(m.scene.arcade).not.toBe(first.scene.arcade);
  });

  it('an unknown skin falls back to Chalk and Iron', () => {
    expect(skinOf(undefined)).toBe('chalk');
    expect(skinOf('arcade')).toBe('arcade');
  });
});

describe('what a workout amounts to', () => {
  it('adds up the weight moved and compares it with the same exercises last time', () => {
    const h = { ...past('Bench', [[100, 8], [100, 8]]), ...past('Fly', [[30, 10], [30, 10]]) };
    const d = summary(workout([item('Bench'), item('Fly')], { Bench: [[110, 8], [110, 8]], Fly: [[30, 10], [30, 10]] }, h), h);
    expect(d.total).toBe(2360);
    expect(d.lastTotal).toBe(2200);
    expect(d.full).toBe(true);
    expect(lastLine(d, 'lb')).toBe('160 lb more than last time');
    expect(lastLine(d, 'kg')).toBe('73 kg more than last time');
    expect(d.records.map((e) => e.name)).toEqual(['Bench']);
    expect(headline(d)).toBe('1 new record');
    expect(recordText(d.records[0], d.records[0].record!, 'lb')).toMatchObject({ value: '110 lb × 8', was: 'was 100 lb', plus: '+10 lb' });
  });

  it('never compares a workout with itself once the account has sent it back', () => {
    const h = past('Bench', [[100, 8], [100, 8]]);
    const s = workout([item('Bench')], { Bench: [[110, 8], [110, 8]] }, h);
    const back: History = { Bench: [...h.Bench, { day: '2026-12-24', sessionId: s.id, sets: [{ lb: 110, reps: 8, type: 'working' }, { lb: 110, reps: 8, type: 'working' }] }] };
    expect(summaryFacts(s, back)).toEqual(summaryFacts(s, h));
  });

  it('a first workout is called that, with nothing invented to compare it with', () => {
    const d = summary(workout([item('Bench')], { Bench: [[50, 8], [50, 8]] }));
    expect(d.first).toBe(true);
    expect(d.lastTotal).toBeNull();
    expect(lastLine(d, 'lb')).toBe('Your first time with this exercise');
    expect(wins(d, 'lb').map((w) => w.kind)).toContain('start');
  });

  it('a workout cut short says how much was done and is never called full', () => {
    const h = past('Bench', [[50, 8], [50, 8]]);
    const d = summary(workout([item('Bench'), item('Fly')], { Bench: [[50, 8]] }, h), h);
    expect(d.full).toBe(false);
    expect(lastLine(d, 'lb')).toBe('1 of 4 planned sets');
    expect(d.exercises.find((e) => e.name === 'Fly')?.sets).toEqual([]);
    expect(d.did).toHaveLength(1);
    expect(wins(d, 'lb').some((w) => w.kind === 'full')).toBe(false);
  });

  it('counts reps when no weight was moved, and minutes when it was all cardio', () => {
    const body = summary(workout([item('Pull-up', { unit: 'bw' })], { 'Pull-up': [[null, 10], [null, 9]] }));
    expect([body.measure, body.total]).toEqual(['reps', 19]);
    const cardio = summary(workout([item('Run', { unit: 'bw', sets: 1, cardio: { minutes: 20, distance: null, distanceUnit: null, calories: null } as never })], { Run: [[1200, 0]] }));
    expect(cardio.measure).toBe('time');
    expect(amountText(cardio.total, cardio.measure, 'lb')).toBe('20 min');
    // Beside weight, bodyweight reps are counted apart and never added to pounds.
    const both = summary(workout([item('Bench'), item('Push-up', { unit: 'bw' })], { Bench: [[50, 10], [50, 10]], 'Push-up': [[null, 20], [null, 20]] }));
    expect([both.total, both.bodyReps]).toEqual([1000, 40]);
  });

  it('every set stands once, in the order it was logged, spread between the start and the finish', () => {
    const d = summary(workout([item('Bench'), item('Fly')], { Bench: [[50, 8], [50, 8]], Fly: [[20, 8], [20, 8]] }));
    expect(d.sets.map((x) => `${x.ex}-${x.n}`)).toEqual(['0-1', '0-2', '1-1', '1-2']);
    for (let i = 1; i < d.sets.length; i++) expect(d.sets[i].at).toBeGreaterThan(d.sets[i - 1].at);
    expect(d.sets[0].at).toBeGreaterThan(0);
    expect(d.sets.at(-1)!.at).toBeLessThan(1);
    expect(setText(d.sets[0], 'lb')).toBe('50 × 8');
  });

  it('a long break does not push the sets into a corner', () => {
    const at = spread([0, MIN, 2 * MIN, 90 * MIN, 91 * MIN]);
    expect(at[3] - at[2]).toBeLessThan(0.5);
    expect(spread([])).toEqual([]);
    expect(spread([5])[0]).toBeGreaterThan(0);
  });

  it('a workout with nothing logged still makes a summary', () => {
    const d = summary(workout([item('Bench')], {}));
    expect([d.done, d.total, d.full]).toEqual([0, 0, false]);
    expect(smallPrint(d).at(-1)).toBe('0 of 2 sets');
  });
});

describe('fitting it on the screen', () => {
  it('folds the smallest exercises into one line, and loses no weight doing it', () => {
    const names = Array.from({ length: 12 }, (_, i) => `Lift ${i}`);
    const d = summary(workout(names.map((n) => item(n)), Object.fromEntries(names.map((n, i) => [n, [[10 + i, 8], [10 + i, 8]] as [number, number][]]))));
    const list = fold(d, 6);
    expect(list).toHaveLength(6);
    expect(list.at(-1)).toMatchObject({ short: '7 more', stands: 7 });
    expect(list.reduce((a, e) => a + e.size, 0)).toBe(d.total);
    expect(fold(d, 12)).toBe(d.did);
  });

  it('shortens long names', () => {
    expect(shortName('Incline Dumbbell Press', 20)).toBe('Incline DB Press');
    expect(shortName('Alternating Dumbbell Bicep Curl').length).toBeLessThanOrEqual(14);
  });
});

describe('the summaries\' colors', () => {
  it('every color a summary asks for by name is in tokens/summary.json', () => {
    const root = join(import.meta.dirname, '../..');
    const known = new Set(Object.keys(JSON.parse(readFileSync(join(root, 'tokens/summary.json'), 'utf8')).colors));
    const dir = join(root, 'src/app/app/workout/summary');
    const asked = readdirSync(dir).flatMap((f) => [...readFileSync(join(dir, f), 'utf8').matchAll(/\b(?:color|hex|lit|c)\('([a-z0-9-]+)'\)/g)].map((m) => m[1]));
    asked.push(...[...readFileSync(join(root, 'src/styles/summary.css'), 'utf8').matchAll(/var\(--sum-([a-z0-9-]+)/g)].map((m) => m[1]));
    expect(asked.length).toBeGreaterThan(40);
    expect(asked.filter((n) => !known.has(n))).toEqual([]);
  });
});
