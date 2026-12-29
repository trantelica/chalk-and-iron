// The release block (docs/FORM_DEMOS.md Section 3): no lift reaches anyone
// without a passing review of exactly what is drawn and written now.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Lift } from '@/form/lift';
import { DEMOS, demosFor, type Slug } from '@/form/lifts';
import library from '@data/starter-library.json';
import { measure, type Measured } from './measure';
import { loadMotion, loadRecord, releaseProblems, type LiftRecord } from './record';

describe.each(Object.keys(DEMOS) as Slug[])('%s', (slug) => {
  it('may be shown as widely as it is', async () => {
    const { lift } = await DEMOS[slug].load();
    expect(releaseProblems({ lift, release: DEMOS[slug].release, record: loadRecord(slug), motion: loadMotion(slug) })).toEqual([]);
  });
  it('is a lift in the starter library, under its own name', async () => {
    const { lift } = await DEMOS[slug].load();
    expect(DEMOS[slug].name).toBe(lift.name);
    expect(library.exercises.some((e) => e.name === lift.name && !('cardio' in e))).toBe(true);
    expect(slug).toBe(lift.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  });
});

it('every record belongs to a lift that has been drawn', () => {
  const folder = join(import.meta.dirname, '../../data/form-reviews');
  const filed = [...readdirSync(folder), ...readdirSync(join(folder, 'motion'))].filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  expect(filed.filter((f) => !(f in DEMOS))).toEqual([]);
});

it('shows drafts to nobody, and lifts Nate has not opened only to the admin', () => {
  for (const s of demosFor(true)) expect(DEMOS[s].release).not.toBe('draft');
  for (const s of demosFor(false)) expect(DEMOS[s].release).toBe('everyone');
});

describe('the block itself, on a copy of the squat', () => {
  let lift: Lift;
  let measured: Measured;
  const slug = 'barbell-back-squat';
  const record = () => structuredClone(loadRecord(slug)) as LiftRecord;
  const check = (o: { lift?: Lift; release?: 'admin' | 'everyone'; record?: unknown; measured?: Measured }) =>
    releaseProblems({ lift, release: 'admin', record: record(), motion: loadMotion(slug), measured, ...o }).join('\n');
  beforeAll(async () => { lift = (await DEMOS[slug].load()).lift; measured = measure(lift); });

  it('lets the reviewed lift through', () => expect(check({})).toBe(''));
  it('stops a lift with no record', () => expect(check({ record: null })).toContain('it has no record'));
  it('stops a changed word', () => expect(check({ lift: { ...lift, lookFor: `${lift.lookFor} Always.` } })).toContain('changed after its review'));
  it('stops a changed tempo', () => expect(check({ lift: { ...lift, phases: lift.phases.map((p, i) => (i === 1 ? { ...p, seconds: 3 } : p)) } })).toContain('changed after its review'));
  it('stops a joint that moved a centimeter', () => {
    const pose: Lift['pose'] = (d) => { const p = lift.pose(d); p.leg.L.ankle.x += 0.01; return p; };
    expect(check({ lift: { ...lift, pose } })).toContain('its drawing moved after its review');
  });
  it('stops equipment that changed size', () => {
    const gear: Lift['gear'] = (m) => { const g = lift.gear(m); g.root.children[0].children[1].scale.setScalar(1.1); return g; };
    expect(check({ lift: { ...lift, gear } })).toContain('its drawing moved after its review');
  });
  it('stops an open Major point, but not an open Minor one', () => {
    const r = record();
    r.review.points.push({ id: 'X', severity: 'Minor', point: 'A small thing', outcome: 'open', how: 'Not settled' });
    expect(check({ record: r })).toBe('');
    r.review.points[r.review.points.length - 1].severity = 'Major';
    expect(check({ record: r })).toContain('point X (Major) is still open');
  });
  it('stops a held verdict, a missed planted fault, and a review with no video', () => {
    const r = record();
    r.review.verdict = 'held';
    r.review.planted.found = false;
    r.review.video = false;
    const said = check({ record: r });
    expect(said).toContain('its review is held');
    expect(said).toContain('missed the planted fault');
    expect(said).toContain('has not watched it move');
  });
  it('stops a lift passed by its own builder', () => {
    const r = record();
    r.review.model = 'Opus 5.6';
    expect(check({ record: r })).toContain('cannot pass its own lift');
  });
  it('stops a claim with no source that is not marked as judgment', () => {
    const r = record();
    r.brief.claims.push({ claim: 'Everyone should do this' });
    expect(check({ record: r })).toContain('a claim needs a source');
  });
  it("opens to everyone only with Nate's yes", () => {
    const r = record();
    r.nate.openToEveryone = null;
    expect(check({ release: 'everyone', record: r })).toContain("Nate's yes to open it is not on record");
    r.nate.openToEveryone = '2026-12-31';
    expect(check({ release: 'everyone', record: r })).toBe('');
  });
});
