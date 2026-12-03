// The starter library and vocabulary (spec Section 4; design question 28).
import { describe, expect, it } from 'vitest';
import starter from '../data/starter-library.json';
import { nameKey } from '@/rules/names';

const groups = new Map(starter.vocabulary.muscle_groups.map((g) => [g.name, g.focus]));
// The thirteen starter cardio exercises (Nate, 30 Nov 2026; version 3) have their own rules, below.
type Ex = (typeof starter.exercises)[number] & { cardio?: boolean };
const all = starter.exercises as Ex[];
const lifts = all.filter((e) => !e.cardio) as (Ex & { muscle_group: string; focus?: string | null; alternates: { bodyweight: string; basic_gym: string; full_gym: string } })[];
const cardio = all.filter((e) => e.cardio);

describe('starter library', () => {
  it('holds the 227 exercises Nathan approved on 17 November 2026 and the 13 cardio exercises Nate approved on 30 November (version 3)', () => {
    expect(starter.version).toBe(3);
    expect(lifts.length).toBe(227);
    expect(cardio.map((e) => [e.name, e.equipment])).toEqual([
      ['Treadmill Run', 'cardio machine'], ['Outdoor Run', 'bodyweight'], ['Incline Treadmill Walk', 'cardio machine'],
      ['Outdoor Walk', 'bodyweight'], ['Stationary Bike', 'cardio machine'], ['Outdoor Ride', 'bodyweight'],
      ['Rowing Machine', 'cardio machine'], ['Elliptical', 'cardio machine'], ['Stair Climber', 'cardio machine'],
      ['Air Bike', 'cardio machine'], ['Ski Erg', 'cardio machine'], ['Swim', 'bodyweight'], ['Jump Rope', 'bodyweight'],
    ]);
  });

  it('gives a cardio exercise no muscle group, no weight and no alternates (they are optional for cardio)', () => {
    for (const e of cardio) {
      expect('muscle_group' in e, e.name).toBe(false);
      expect([e.default_unit, e.assisted, e.load_count], e.name).toEqual(['bw', false, 1]);
      expect(Object.keys(e.alternates), e.name).toEqual([]);
    }
  });

  it('links every alternate to another starter exercise, so a swap keeps its own history', () => {
    const names = new Set(lifts.map((e) => e.name));
    for (const e of lifts) {
      for (const a of [e.alternates.bodyweight, e.alternates.basic_gym, e.alternates.full_gym]) {
        expect(names.has(a), `${e.name} -> ${a}`).toBe(true);
      }
    }
  });

  it('uses only vocabulary values, with a focus from the exercise\'s own muscle group', () => {
    for (const e of lifts) {
      expect(groups.has(e.muscle_group), e.name).toBe(true);
      if (e.focus) expect(groups.get(e.muscle_group), e.name).toContain(e.focus);
      expect(starter.vocabulary.equipment, e.name).toContain(e.equipment);
    }
  });

  it('gives every exercise three different alternates, none of them itself', () => {
    for (const e of lifts) {
      const alts = [e.alternates.bodyweight, e.alternates.basic_gym, e.alternates.full_gym];
      expect(alts.every((a) => typeof a === 'string' && a.length > 0), e.name).toBe(true);
      expect(new Set(alts.map(nameKey)).size, e.name).toBe(3);
      expect(alts.map(nameKey), e.name).not.toContain(nameKey(e.name));
      expect(e.alternates.bodyweight.startsWith('Bodyweight'), e.name).toBe(true);
    }
  });

  it('has no near-duplicate names', () => {
    const keys = all.map((e) => nameKey(e.name));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('uses the default seconds: 45 work, 120 rest multi-joint, 90 single-joint, and bodyweight units for bodyweight and band equipment', () => {
    for (const e of lifts) {
      expect(e.work_seconds).toBe(45);
      expect([90, 120]).toContain(e.rest_seconds);
      // Bands are bodyweight: their resistance is not standardized (Nathan, 17 Nov 2026).
      expect(e.default_unit === 'bw', e.name).toBe(e.equipment === 'bodyweight' || e.equipment === 'band');
    }
  });

  it('matches the spec\'s starter vocabulary', () => {
    expect([...groups.keys()]).toEqual(['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Core', 'Glutes', 'Calves', 'Quads', 'Hamstrings', 'Adductors', 'Abductors']);
    expect(starter.vocabulary.equipment).toEqual(['barbell', 'dumbbell', 'kettlebell', 'cable', 'selectorized machine', 'plate-loaded machine', 'Smith machine', 'bodyweight', 'band', 'cardio machine']);
  });
});
