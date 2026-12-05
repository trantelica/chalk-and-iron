// Stage 6A: the time zone helpers behind Settings' choice and Home's notice.
import { describe, expect, it } from 'vitest';
import { allZones, isZoneName, searchZones, zoneDiffers, zoneLine, zoneOffset, zonePlace } from '@/rules/time-zone';
import { trainingDay } from '@/rules/days';

describe('the time zone helpers', () => {
  it('accept the names the database accepts, and nothing else', () => {
    for (const z of ['America/Denver', 'America/Argentina/Buenos_Aires', 'Asia/Kolkata', 'UTC', 'Pacific/Port_Moresby']) expect(isZoneName(z), z).toBe(true);
    for (const z of ['US/Mountain', 'Etc/GMT+7', 'EST5EDT', 'posix/America/Denver', 'america/denver', '', 'GMT', null, undefined]) expect(isZoneName(z), String(z)).toBe(false);
  });

  it('list every zone the browser knows, real names only, with UTC', () => {
    const zones = allZones();
    expect(zones.length).toBeGreaterThan(300);
    expect(zones).toContain('America/Denver');
    expect(zones).toContain('UTC');
    expect(zones.every(isZoneName)).toBe(true);
  });

  it('read plainly, with the offset of the moment', () => {
    expect(zonePlace('America/New_York')).toBe('New York');
    expect(zonePlace('America/Argentina/Buenos_Aires')).toBe('Buenos Aires, Argentina');
    expect(zoneOffset('America/Denver', new Date('2026-12-05T12:00:00Z'))).toBe('UTC−7');
    expect(zoneOffset('America/Denver', new Date('2026-07-05T12:00:00Z'))).toBe('UTC−6');
    expect(zoneOffset('Asia/Kolkata', new Date('2026-12-05T12:00:00Z'))).toBe('UTC+5:30');
    expect(zoneLine('America/Denver', new Date('2026-12-05T12:00:00Z'))).toBe('Denver (America/Denver), UTC−7');
    expect(zoneLine('UTC')).toBe('UTC');
  });

  it('find a zone by city, best match first', () => {
    const zones = allZones();
    expect(searchZones(zones, 'new y')[0]).toBe('America/New_York');
    expect(searchZones(zones, 'denver')).toEqual(['America/Denver']);
    expect(searchZones(zones, 'buenos')[0]).toMatch(/Buenos_Aires$/);
    expect(searchZones(zones, 'Mountain time')).toEqual([]);
    expect(searchZones(zones, '').length).toBe(30);
  });

  it('notice a different zone, but not an old alias of the same one', () => {
    expect(zoneDiffers('America/Denver', 'America/New_York')).toBe(true);
    expect(zoneDiffers('America/Denver', 'America/Denver')).toBe(false);
    expect(zoneDiffers('America/Denver', null)).toBe(false);
    expect(zoneDiffers('Asia/Kolkata', 'Asia/Calcutta')).toBe(false);
  });

  it('the training day follows whichever zone the account is on', () => {
    const at = new Date('2026-11-10T01:00:00Z'); // 10:00 am on the 10th in Tokyo, 8:00 pm on the 9th in New York
    expect(trainingDay(at, 'Asia/Tokyo')).toBe('2026-11-10');
    expect(trainingDay(at, 'America/New_York')).toBe('2026-11-09');
  });
});
