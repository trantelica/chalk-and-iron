// The record every lift carries (docs/FORM_DEMOS.md Section 3) and the rules
// that decide whether it may ship. data/form-reviews/<slug>.json is the record;
// data/form-reviews/motion/<slug>.json is the drawing as it was reviewed.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { skeleton, type FrameName } from '@/form/figure';
import type { Lift } from '@/form/lift';
import type { Release } from '@/form/lifts';
import { MAY_MOVE, motionOf, moved, wordsOf, type Motion } from './fingerprint';
import { measure, type Measured } from './measure';

const day = z.string().regex(/^\d{4}-\d\d-\d\d$/);
const text = z.string().trim().min(3);
export const Severity = z.enum(['Critical', 'Major', 'Moderate', 'Minor']);

export const RecordShape = z.strictObject({
  name: text,
  family: text,
  brief: z.strictObject({
    setup: text,
    range: text,
    tempo: text,
    /** Every safety or muscle claim: a source, or marked as our judgment. */
    claims: z.array(z.strictObject({ claim: text, source: z.url().optional(), judgment: z.literal(true).optional() }).refine((c) => !!c.source !== !!c.judgment, 'a claim needs a source, or judgment: true')).min(1),
    /** Numbers this lift must hit. `at` is a depth from 0 to 1 in eighths; without it, the whole rep must. Names are those in numbersAt (tests/form/measure.ts). */
    targets: z.array(z.strictObject({ number: text, at: z.number().min(0).max(1).multipleOf(0.125).optional(), min: z.number().optional(), max: z.number().optional(), why: text }).refine((t) => t.min !== undefined || t.max !== undefined, 'a target needs min or max')).min(3),
    /** Where the body is meant to touch or press into something, and how far in cm. */
    contacts: z.array(z.strictObject({ a: text, b: text, upTo: z.number().positive().max(4), why: text })),
    /** A general limit this lift has a good reason to pass. */
    exceptions: z.array(z.strictObject({ check: text, limit: z.number(), why: text })),
  }),
  review: z.strictObject({
    /** The model name the reviewer showed. Never the builder's own. */
    model: text,
    dates: z.array(day).min(1),
    /** As many as it takes to agree (Nate, 28 Dec 2026). */
    rounds: z.number().int().min(1),
    blindStandard: z.boolean(),
    video: z.boolean(),
    /** The fault planted in this lift's batch, and whether the reviewer found it. */
    planted: z.strictObject({ what: text, found: z.boolean() }),
    points: z.array(z.strictObject({ id: z.string().min(1), severity: Severity, point: text, outcome: z.enum(['changed', 'withdrawn', 'kept by agreement', 'open']), how: text })),
    verdict: z.enum(['pass', 'held']),
    reason: text,
    /** wordsOf the lift, as reviewed. */
    words: z.string().regex(/^[0-9a-f]{64}$/),
  }),
  nate: z.strictObject({
    /** The day Nate said yes to opening it to everyone. */
    openToEveryone: day.nullable(),
  }),
});
export type LiftRecord = z.infer<typeof RecordShape>;

const FOLDER = join(import.meta.dirname, '../../data/form-reviews');
const read = (p: string) => (existsSync(join(FOLDER, p)) ? JSON.parse(readFileSync(join(FOLDER, p), 'utf8')) : null);
export const loadRecord = (slug: string): unknown => read(`${slug}.json`);
export const loadMotion = (slug: string): Motion | null => read(`motion/${slug}.json`);

// ---- gate 3: every number inside its limit

/** For every lift. A lift with a good reason to pass one says so in its record's exceptions. */
export const LIMITS: Record<string, { limit: number; most?: true; of: (m: Measured) => number; says: string }> = {
  'limb length': { limit: 2, most: true, of: (m) => m.limbError, says: 'mm a limb stretches' },
  'elbow closed': { limit: 25, of: (m) => Math.min(m.range.elbowL[0], m.range.elbowR[0]), says: 'degrees, the tightest elbow' },
  'knee closed': { limit: 30, of: (m) => Math.min(m.range.kneeL[0], m.range.kneeR[0]), says: 'degrees, the tightest knee' },
  'wrist sideways': { limit: 15, most: true, of: (m) => Math.max(m.range.wristSidewaysL[1], m.range.wristSidewaysR[1]), says: 'degrees a gripping wrist tilts sideways' },
  'wrist bend': { limit: 15, most: true, of: (m) => Math.max(...['L', 'R'].flatMap((k) => m.range[`wristBend${k}`].map(Math.abs))), says: 'degrees a gripping wrist bends back or forward' },
  'palm bend': { limit: 90, most: true, of: (m) => Math.max(...['L', 'R'].flatMap((k) => m.range[`palmBend${k}`].map(Math.abs))), says: 'degrees the wrist of a flat hand bends' },
  'toes pointed': { limit: 55, most: true, of: (m) => Math.max(m.range.ankleL[1], m.range.ankleR[1]), says: 'degrees an ankle points the toes' },
  'shin over toes': { limit: -40, of: (m) => Math.min(m.range.ankleL[0], m.range.ankleR[0]), says: 'degrees an ankle bends the other way' },
  'knee off the toe line': { limit: 8, most: true, of: (m) => Math.max(m.range.kneeOffToesL[1], m.range.kneeOffToesR[1]), says: 'cm a knee strays from where its toes point' },
  'feet planted': { limit: 0.5, most: true, of: (m) => m.footSlip, says: 'cm a foot slides' },
  'top speed': { limit: 3, most: true, of: (m) => m.topSpeed, says: 'm/s, the fastest joint' },
  'sudden jumps': { limit: 30, most: true, of: (m) => m.topAcceleration, says: 'm/s2, the sharpest change of speed' },
  'sudden turn': { limit: 300, most: true, of: (m) => Math.max(0, ...m.turns.map((t) => t.fastest)), says: 'degrees a second, the fastest a hand or a piece of equipment turns' },
  'handle turning in the hand': { limit: 20, most: true, of: (m) => Math.max(0, ...m.handles.map((h) => h.turns)), says: 'degrees a held handle turns against the hand holding it' },
  'handle across the fist': { limit: 15, most: true, of: (m) => Math.max(0, ...m.handles.map((h) => h.off)), says: 'degrees a held handle strays from running straight across the fist' },
  'handle leaves the hand': { limit: 0.5, most: true, of: (m) => Math.max(0, ...m.handles.map((h) => h.away)), says: 'cm a hand comes off the handle it holds' },
  "each arm's own hand": { limit: 0, most: true, of: (m) => m.wrongHands, says: 'moments, out of 82, when an arm carries the other hand' },
  'empty hands': { limit: 0, most: true, of: (m) => m.empty, says: 'gripping hands with nothing in them' },
  'body above the floor': { limit: -0.5, of: (m) => m.lowest.body, says: 'cm, the lowest part of the body' },
  'equipment above the floor': { limit: -0.5, of: (m) => m.lowest.gear, says: 'cm, the lowest piece of equipment' },
};
/** Two things may overlap by this many cm before it counts as one passing through the other. */
const OVERLAP = 0.3;
const show = (n: number) => String(Math.round(n * 10) / 10);

export function measuredProblems(m: Measured, brief: LiftRecord['brief']): string[] {
  const bad: string[] = [];
  const used = new Set<string>();
  for (const [check, l] of Object.entries(LIMITS)) {
    const x = brief.exceptions.find((e) => e.check === check);
    const limit = x?.limit ?? l.limit;
    const v = l.of(m);
    if (!(l.most ? v <= limit : v >= limit)) bad.push(`${check}: ${show(v)} ${l.says}; the limit is ${limit}`);
    if (x && (l.most ? v <= l.limit : v >= l.limit)) bad.push(`${check}: the exception is not needed`);
  }
  for (const e of brief.exceptions) if (!LIMITS[e.check]) bad.push(`no check is called "${e.check}"`);
  for (const t of brief.targets) {
    const all = m.numbers[t.number];
    if (!all) { bad.push(`no number is called "${t.number}"`); continue; }
    const [low, high] = t.at === undefined ? m.range[t.number] : [all[t.at * 8], all[t.at * 8]];
    if (t.min !== undefined && low < t.min) bad.push(`${t.number}${t.at === undefined ? '' : ` at ${t.at}`}: ${show(low)} is under ${t.min} (${t.why})`);
    if (t.max !== undefined && high > t.max) bad.push(`${t.number}${t.at === undefined ? '' : ` at ${t.at}`}: ${show(high)} is over ${t.max} (${t.why})`);
  }
  for (const g of m.gaps) {
    const c = brief.contacts.find((x) => x.a === g.a && x.b === g.b);
    if (c) used.add(`${c.a}+${c.b}`);
    const may = c?.upTo ?? OVERLAP;
    if (-g.cm > may) bad.push(`${g.a} goes ${show(-g.cm)} cm into the ${g.b} at depth ${g.depth}; ${may} is allowed`);
  }
  for (const c of brief.contacts) if (!used.has(`${c.a}+${c.b}`)) bad.push(`the contact ${c.a} + ${c.b} never happens`);
  return bad;
}

/** Faults in the recipe itself, before anything is measured. */
export function recipeProblems(l: Lift): string[] {
  const bad: string[] = [];
  l.phases.forEach((p, i) => {
    const next = l.phases[(i + 1) % l.phases.length];
    // On a lift that goes round, its far end is its start: checked below.
    if (p.to !== next.from && !(l.round && p.to === 1 && next.from === 0)) bad.push(`phase ${i + 1} ends at ${p.to} but the next starts at ${next.from}`);
    if (p.seconds <= 0 || p.seconds > 10) bad.push(`phase ${i + 1} lasts ${p.seconds} s`);
    if (!l.steps[p.step]) bad.push(`phase ${i + 1} points at a step that is not there`);
  });
  if (l.round) {
    const [a, b] = [skeleton(l.pose(0)), skeleton(l.pose(1))];
    if (Object.keys(a).some((k) => a[k as FrameName].o.distanceTo(b[k as FrameName].o) > 0.001)) bad.push('it goes round, but its far end is not its start');
  }
  if (l.steps.length !== 3) bad.push(`${l.steps.length} steps; every lift has three`);
  if (l.views.length < 3) bad.push('fewer than three views');
  if (!l.views.some(([, az]) => az === l.view.az)) bad.push('the opening view is not one of the views');
  for (const [what, s] of [...l.steps.map(([t, x]) => [t, x]), ['Look for', l.lookFor], ['Common mistake', l.mistake]]) {
    if (!s.trim() || s.length > 340) bad.push(`"${what}" is empty or longer than 340 characters`);
    if (/hold(ing)? your breath/i.test(s)) bad.push(`"${what}" tells a beginner to hold their breath`);
  }
  const lit = [...l.main, ...l.help];
  if (!l.main.length || new Set(lit).size !== lit.length) bad.push('a muscle is missing or listed twice');
  if (l.steady?.some((s) => !l.help.includes(s))) bad.push('a steady muscle must also be a helping one');
  return bad;
}

// ---- the release block

/** Why this lift may not be shown as widely as it asks to be. Empty means it may. */
export function releaseProblems(o: { lift: Lift; release: Release; record: unknown; motion: Motion | null; measured?: Measured }): string[] {
  const bad = recipeProblems(o.lift);
  const parsed = RecordShape.safeParse(o.record);
  if (o.release === 'draft' && !o.record) return bad;
  if (!parsed.success) return [...bad, o.record ? `its record is incomplete: ${z.prettifyError(parsed.error)}` : 'it has no record'];
  const r = parsed.data;
  if (r.name !== o.lift.name) bad.push('its record is for another lift');
  bad.push(...measuredProblems(o.measured ?? measure(o.lift), r.brief));
  if (o.release === 'draft') return bad;

  const v = r.review;
  if (v.verdict !== 'pass') bad.push(`its review is held: ${v.reason}`);
  for (const p of v.points) if (p.outcome === 'open' && (p.severity === 'Critical' || p.severity === 'Major')) bad.push(`point ${p.id} (${p.severity}) is still open`);
  if (!v.blindStandard) bad.push('the reviewer did not write its own standard first');
  if (!v.video) bad.push('the reviewer has not watched it move');
  if (!v.planted.found) bad.push('the reviewer missed the planted fault, so its video verdict does not count');
  if (/claude|opus|sonnet|haiku|fable/i.test(v.model)) bad.push('the builder cannot pass its own lift');
  if (v.words !== wordsOf(o.lift)) bad.push('its words, timing or muscles changed after its review');
  if (!o.motion) bad.push('the drawing that was reviewed is not on file');
  else { const m = moved(o.motion, motionOf(o.lift)); if (m.mm > MAY_MOVE) bad.push(`its drawing moved after its review: ${m.what} by ${m.mm} mm`); }
  if (o.release === 'everyone' && !r.nate.openToEveryone) bad.push("Nate's yes to open it is not on record");
  return bad;
}
