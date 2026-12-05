import { describe, expect, it } from 'vitest';
import { capitalizeName } from '../../src/rules/capitalize';
import { nameTaken } from '../../src/rules/vocabulary';
import { findNearDuplicate } from '../../src/rules/names';

describe('capitalizeName', () => {
  it('raises the first letter of each word', () => {
    expect(capitalizeName('incline dumbbell press')).toBe('Incline Dumbbell Press');
    expect(capitalizeName('  bench   press ')).toBe('Bench   Press');
    expect(capitalizeName('upper body a')).toBe('Upper Body A');
  });
  it('leaves words that already have a capital alone', () => {
    expect(capitalizeName('RDL')).toBe('RDL');
    expect(capitalizeName('ez-bar curl')).toBe('Ez-Bar Curl');
    expect(capitalizeName('EZ-bar curl')).toBe('EZ-bar Curl');
    expect(capitalizeName('iPhone stand')).toBe('iPhone Stand');
    expect(capitalizeName('DB row')).toBe('DB Row');
    expect(capitalizeName('Bench press')).toBe('Bench Press');
  });
  it('handles hyphens, slashes and apostrophes', () => {
    expect(capitalizeName('push-up')).toBe('Push-Up');
    expect(capitalizeName('farmer\'s walk')).toBe('Farmer\'s Walk');
    expect(capitalizeName('chin/pull-up')).toBe('Chin/Pull-Up');
  });
  it('leaves numbers and symbols alone, and raises a letter after them', () => {
    expect(capitalizeName('45° incline press')).toBe('45° Incline Press');
    expect(capitalizeName('3/4 squat')).toBe('3/4 Squat');
    expect(capitalizeName('5x5 week')).toBe('5x5 Week');
    expect(capitalizeName('week 2')).toBe('Week 2');
  });
  it('is idempotent and tolerates empty text', () => {
    for (const s of ['hip thrust', 'EZ-bar curl', "farmer's walk", '']) expect(capitalizeName(capitalizeName(s))).toBe(capitalizeName(s));
    expect(capitalizeName('   ')).toBe('');
  });
  it('does not change the case-insensitive "already in this list" checks', () => {
    // Saved names stay as they were, so a lowercase one still matches a capitalized entry.
    expect(nameTaken(capitalizeName('bench press'), [{ id: '1', name: 'bench press' }])).toBe(true);
    expect(nameTaken(capitalizeName('Bench Press'), [{ id: '1', name: 'bench press' }])).toBe(true);
    expect(findNearDuplicate(capitalizeName('db row'), ['DB Row'])).toBe('DB Row');
  });
});
