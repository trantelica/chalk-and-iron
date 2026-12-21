// The planner's exercise search (fix-order item 10).
import { describe, expect, it } from 'vitest';
import { exerciseLabel, filterExercises } from '@/rules/exercise-search';

const lib = [
  { id: '1', name: 'Barbell Bench Press' },
  { id: '2', name: 'Bench Dip' },
  { id: '3', name: 'Dumbbell Bench Press' },
  { id: '4', name: 'Rowing Machine', is_cardio: true },
  { id: '5', name: 'Old Press', archived_at: '2026-12-01T00:00:00Z' },
  { id: '6', name: 'Barbell Curl' },
];
const ids = (q: string) => filterExercises(lib, q).map((x) => x.id);

describe('exercise search', () => {
  it('shows everything for a blank search, in the order given', () => {
    expect(ids('')).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(ids('   ')).toEqual(['1', '2', '3', '4', '5', '6']);
  });
  it('ignores capitals and finds a part of a name', () => {
    expect(ids('CURL')).toEqual(['6']);
    expect(ids('chin')).toEqual(['4']);
  });
  it('needs every word, in any order', () => {
    expect(ids('press bench')).toEqual(['1', '3']);
    expect(ids('bench dumbbell')).toEqual(['3']);
    expect(ids('bar press')).toEqual(['1']);
  });
  it('puts names that start with the first word before the rest', () => {
    expect(ids('bench')).toEqual(['2', '1', '3']);
  });
  it('puts a name that starts with the whole search before one that only starts with its first word', () => {
    const l = [{ id: 'a', name: 'Barbell Bench Press' }, { id: 'b', name: 'Barbell Curl' }, { id: 'c', name: 'Curl Bar Hold' }];
    expect(filterExercises(l, 'curl bar').map((x) => x.id)).toEqual(['c', 'b']);
    expect(filterExercises(l, 'barbell cu').map((x) => x.id)).toEqual(['b']);
    expect(filterExercises(l, 'barbell').map((x) => x.id)).toEqual(['a', 'b']);
  });
  it('shows nothing when no name matches, and tolerates extra spaces', () => {
    expect(ids('zzz')).toEqual([]);
    expect(ids('  bench   dip ')).toEqual(['2']);
  });
  it('writes a heart before cardio and (archived) after an archived exercise', () => {
    expect(exerciseLabel(lib[3])).toBe('♥ Rowing Machine');
    expect(exerciseLabel(lib[4])).toBe('Old Press (archived)');
    expect(exerciseLabel(lib[0])).toBe('Barbell Bench Press');
  });
});
