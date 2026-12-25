// The finished-workout summary (spec Section 6, "The workout is finished"):
// what a workout amounted to, what it earned, and which of the skin's three
// summaries shows it. Pure, so it is tested directly; the drawing is in
// src/app/app/workout/summary/.
import { cardioText, metres, timeText, type CardioLog, type CardioRecordType } from './cardio';
import { pickDifferent } from './celebrations';
import type { Skin } from './look';
import {
  efficiencyOf, kindOf, liveBlocks, pastFacts, realSessions, setsDone, setsPlanned,
  type History, type LoggedSet, type PastSession, type Session, type SessionExercise,
} from './session';
import { KG_PER_LB, displayWeight, fromPounds, type WeightUnit } from './units';
import { RECORD_LABEL, celebrationName, mmss, readClock, setVolume, type RecordType } from './workout';

// ---------------------------------------------------------------- which summary shows

export type SceneId = 'stack' | 'poster' | 'steel' | 'boss' | 'run' | 'prize' | 'pour' | 'drops' | 'ribbon';

/** The three summaries of each skin (Nate, 24 Dec 2026). */
export const SCENES: Record<Skin, readonly SceneId[]> = {
  chalk: ['stack', 'poster', 'steel'],
  arcade: ['boss', 'run', 'prize'],
  liquid: ['pour', 'drops', 'ribbon'],
};

export const skinOf = (v: string | null | undefined): Skin => (v === 'arcade' || v === 'liquid' ? v : 'chalk');

/** One of the skin's three at random, never the one it showed last time (spec Section 6, Celebrations). */
export function pickScene(skin: Skin, last: SceneId | null | undefined, rand: () => number = Math.random): SceneId {
  const list = SCENES[skin];
  return list[pickDifferent(list.length, last ? list.indexOf(last) : null, rand)];
}

/** What the phone keeps so a summary reopened later is the same one, and the next is another. */
export interface SummaryMemory {
  /** The finish these belong to: a workout reopened and finished again is a new one. */
  finish: string;
  facts: SummaryFacts;
  scene: Partial<Record<Skin, SceneId>>;
  last: Partial<Record<Skin, SceneId>>;
}

/** The memory for this finish: kept as it was if it is the same finish, else new facts and a fresh pick. */
export function rememberSummary(s: Session, skin: Skin, was: SummaryMemory | null, history: History, rand: () => number = Math.random): SummaryMemory {
  const finish = `${s.id}:${s.endedAt}`;
  const same = was?.finish === finish ? was : null;
  if (same?.scene[skin]) return same;
  const scene = pickScene(skin, was?.last?.[skin], rand);
  return {
    finish,
    facts: same?.facts ?? summaryFacts(s, history),
    scene: { ...same?.scene, [skin]: scene },
    last: { ...was?.last, [skin]: scene },
  };
}

// ---------------------------------------------------------------- what came before

/**
 * What this workout is measured against. Worked out once, when the workout
 * finishes: later the account's history already holds this workout, and may no
 * longer hold the old set a record beat.
 */
export interface SummaryFacts {
  /** By exercise: how much it came to last time, in its own measure; null if there was no last time. */
  last: Record<string, number | null>;
  /** By record set: the number it beat (pounds, reps, seconds, metres or calories); null if there was none. */
  was: Record<string, number | null>;
}

/** What an exercise is counted in: weight moved (pounds), reps (bodyweight and assisted) or time (cardio, seconds). */
export type Measure = 'weight' | 'reps' | 'time';
const measureOf = (e: SessionExercise): Measure => (e.cardio ? 'time' : e.unit === 'bw' || e.assisted ? 'reps' : 'weight');

type AnySet = Pick<LoggedSet, 'lb' | 'reps' | 'type'> & { cardio?: CardioLog | null };
const amountOf = (e: SessionExercise, sets: readonly AnySet[]) => sets.reduce((a, l) => a + (e.cardio
  ? l.cardio?.seconds ?? 0
  : setVolume({ id: '', lb: l.lb, reps: l.reps, type: l.type, day: '', order: 0 }, kindOf(e))), 0);

const REPS_FOR: Partial<Record<RecordType, number>> = { heaviest: 1, '6_plus': 6, '10_plus': 10, '20_plus': 20 };
const cardioValue = (t: RecordType, l: CardioLog): number | null =>
  t === 'longest_time' ? l.seconds : t === 'longest_distance' ? metres(l.distance, l.distanceUnit) : t === 'most_calories' ? l.calories : null;

export function summaryFacts(s: Session, history: History): SummaryFacts {
  // This workout may be in the history already, sent back by the account.
  const past: History = Object.fromEntries(Object.entries(history).map(([id, list]) => [id, list.filter((p: PastSession) => p.sessionId !== s.id)]));
  const out: SummaryFacts = { last: {}, was: {} };
  for (const e of Object.values(s.exercises)) {
    const last = realSessions(past, e.exerciseId).at(-1);
    out.last[e.exerciseId] = last ? amountOf(e, last.sets) : null;
    e.logs.forEach((l, i) => {
      const type = celebrationName(l.records);
      if (!type) return;
      const earlier = e.logs.slice(0, i);
      let before: number[];
      if (e.cardio) {
        before = [...(past[e.exerciseId] ?? []).flatMap((p) => p.sets), ...earlier].flatMap((x) => (x.cardio ? [cardioValue(type, x.cardio)] : [])).filter((x): x is number => x !== null);
      } else {
        const sets = [...pastFacts(past, e.exerciseId), ...earlier].filter((x) => x.type !== 'warm_up');
        before = type === 'most_reps' ? sets.map((x) => x.reps)
          : sets.filter((x) => x.reps >= (REPS_FOR[type] ?? 1) && x.lb !== null).map((x) => x.lb as number);
      }
      out.was[l.id] = before.length ? (e.assisted && type !== 'most_reps' ? Math.min(...before) : Math.max(...before)) : null;
    });
  }
  return out;
}

// ---------------------------------------------------------------- the workout, ready to draw

export interface SumSet {
  id: string;
  log: LoggedSet;
  warm: boolean;
  /** Which set of its exercise, from 1. */
  n: number;
  /** Its exercise's place in `exercises`. */
  ex: number;
  /** What it adds to its exercise's amount. */
  amount: number;
  /** The same in the workout's own measure; 0 when the exercise is counted in another. */
  size: number;
  record: null | { type: RecordType; label: string; was: number | null };
  /** Where it fell in the workout, 0 to 1, with long breaks drawn in. */
  at: number;
}

export interface SumExercise {
  key: string;
  name: string;
  /** A short form for tight places; never the same as another exercise's. */
  short: string;
  measure: Measure;
  assisted: boolean;
  sets: SumSet[];
  planned: number;
  amount: number;
  size: number;
  /** Its best record of the day: the last one, since each beats the one before. */
  record: SumSet | null;
  /** How much more than last time, in its own measure; null with nothing to compare. */
  up: number | null;
  first: boolean;
  /** Set on the "3 more" that stands for several exercises (see `fold`). */
  stands?: number;
}

export interface Summary {
  name: string;
  seconds: number;
  efficiency: number | null;
  exercises: SumExercise[];
  /** The exercises with at least one set. */
  did: SumExercise[];
  /** Every set, in the order it was logged. */
  sets: SumSet[];
  done: number;
  planned: number;
  /** Everything on the plan was done and nothing was skipped. */
  full: boolean;
  /** What the big number counts: weight if any was moved, else reps, else time. */
  measure: Measure;
  total: number;
  /** The same exercises last time; null unless all of them have one. */
  lastTotal: number | null;
  bodyReps: number;
  records: SumExercise[];
  /** None of these exercises was done before. */
  first: boolean;
}

const ABBREVIATE: [RegExp, string][] = [[/\bDumbbells?\b/i, 'DB'], [/\bBarbell\b/i, 'BB'], [/\bKettlebells?\b/i, 'KB'], [/\bMachine\b/i, 'Mach.'], [/\bSingle[- ](Arm|Leg)\b/i, '1-$1'], [/\bAlternating\b/i, 'Alt.'], [/\bExtensions?\b/i, 'Ext.'], [/\bRomanian Deadlift\b/i, 'RDL']];

/** "Incline Dumbbell Press" as "Incline DB Press"; still too long, it ends with "…". */
export function shortName(name: string, max = 14): string {
  const s = ABBREVIATE.reduce((a, [re, to]) => a.replace(re, to), name.replace(/\s*\(.*?\)/g, '').trim()) || name;
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
}

function shortNames(names: string[]): string[] {
  const out = names.map((n) => shortName(n));
  // Two that shorten alike keep more of their names.
  return out.map((s, i) => (out.some((x, j) => j !== i && x === s && names[j] !== names[i]) ? shortName(names[i], 22) : s));
}

/** Where each set falls between 0 and 1: real gaps, but none so short that two sets touch or so long that a break takes over. */
export function spread(times: number[]): number[] {
  if (!times.length) return [];
  const gaps = times.map((t, i) => (i ? Math.max(0, t - times[i - 1]) : 0));
  const sorted = gaps.slice(1).sort((a, b) => a - b);
  const mid = sorted[Math.floor(sorted.length / 2)] || 1;
  let at = mid * 0.6;
  const pos = gaps.map((g, i) => { if (i) at += Math.min(mid * 2.5, Math.max(mid * 0.45, g)); return at; });
  const end = at + mid * 0.35;
  return pos.map((p) => p / end);
}

export function buildSummary(s: Session, facts: SummaryFacts): Summary {
  // In the order they stand in the workout; one that lost its place but has sets comes last.
  const keys = [...new Set([...liveBlocks(s).flatMap((b) => b.members), ...Object.keys(s.exercises).filter((k) => s.exercises[k].logs.length)])];
  const list = keys.map((k) => s.exercises[k]).filter((e) => e.logs.length || !e.skipped);
  const shorts = shortNames(list.map((e) => e.name));
  const total = (m: Measure) => list.filter((e) => measureOf(e) === m).reduce((a, e) => a + amountOf(e, e.logs), 0);
  const measure: Measure = total('weight') > 0 ? 'weight' : total('reps') > 0 ? 'reps' : total('time') > 0 ? 'time' : 'weight';
  const seen = new Set<string>();

  const exercises = list.map((e, ex): SumExercise => {
    const m = measureOf(e);
    const amount = amountOf(e, e.logs);
    const sets = e.logs.map((l, i): SumSet => {
      const type = celebrationName(l.records);
      const own = amountOf(e, [l]);
      return {
        id: l.id, log: l, warm: l.type === 'warm_up', n: i + 1, ex, amount: own, size: m === measure ? own : 0, at: 0,
        record: type ? { type, label: RECORD_LABEL[type], was: facts.was[l.id] ?? null } : null,
      };
    });
    // The same exercise twice in one workout is compared with last time once.
    const again = seen.has(e.exerciseId);
    seen.add(e.exerciseId);
    const last = again ? null : facts.last[e.exerciseId] ?? null;
    return {
      key: e.key, name: e.name, short: shorts[ex], measure: m, assisted: e.assisted, sets, planned: e.skipped ? e.logs.length : Math.max(e.types.length, e.logs.length),
      amount, size: m === measure ? amount : 0, record: sets.filter((x) => x.record).at(-1) ?? null,
      up: last !== null && sets.length ? amount - last : null, first: !again && last === null,
    };
  });
  const did = exercises.filter((e) => e.sets.length);
  const sets = did.flatMap((e) => e.sets).sort((a, b) => a.log.loggedAt - b.log.loggedAt || a.ex - b.ex || a.n - b.n);
  spread(sets.map((x) => x.log.loggedAt)).forEach((p, i) => { sets[i].at = p; });

  const counted = did.filter((e) => e.measure === measure);
  const done = setsDone(s);
  const planned = Math.max(done, setsPlanned(s));
  const eff = efficiencyOf(s, s.endedAt ?? s.lastActivityAt);
  return {
    name: s.name, seconds: Math.max(0, readClock(s.clock, s.endedAt ?? s.lastActivityAt)), efficiency: eff, exercises, did, sets, done, planned,
    full: done > 0 && done >= planned && !Object.values(s.exercises).some((e) => e.skipped),
    measure, total: counted.reduce((a, e) => a + e.amount, 0),
    lastTotal: counted.length && counted.every((e) => !e.first) ? counted.reduce((a, e) => a + (e.up === null ? 0 : e.amount - e.up), 0) : null,
    bodyReps: did.filter((e) => e.measure === 'reps').reduce((a, e) => a + e.amount, 0),
    records: did.filter((e) => e.record), first: did.length > 0 && did.every((e) => e.first),
  };
}

/**
 * At most `max` exercises, for a summary with room for no more: records first,
 * then the biggest, still in workout order; the rest become one "3 more".
 */
export function fold(d: Summary, max: number): SumExercise[] {
  if (d.did.length <= max) return d.did;
  const keep = new Set([...d.did].sort((a, b) => Number(!!b.record) - Number(!!a.record) || b.size - a.size).slice(0, max - 1));
  const rest = d.did.filter((e) => !keep.has(e));
  const size = rest.reduce((a, e) => a + e.size, 0);
  return [...d.did.filter((e) => keep.has(e)), {
    key: 'more', name: `${rest.length} more exercises`, short: `${rest.length} more`, measure: d.measure, assisted: false, sets: [], planned: 0,
    amount: size, size, record: null, up: null, first: false, stands: rest.length,
  }];
}

// ---------------------------------------------------------------- in words

const whole = (n: number) => Math.round(n).toLocaleString('en-US');
const one = (n: number) => (Math.round(n * 10) / 10).toLocaleString('en-US');

/** An amount as a bare number: pounds in the chosen unit, reps, or whole minutes. */
export const amountNumber = (v: number, m: Measure, unit: WeightUnit): string =>
  m === 'weight' ? whole(unit === 'kg' ? v * KG_PER_LB : v) : m === 'reps' ? whole(v) : whole(v > 0 ? Math.max(1, v / 60) : 0);
/** A difference between two amounts: under half a minute is no difference. */
const gapNumber = (v: number, m: Measure, unit: WeightUnit) => (m === 'time' ? whole(v / 60) : amountNumber(v, m, unit));
export const measureName = (m: Measure, unit: WeightUnit): string => (m === 'weight' ? unit : m === 'reps' ? 'reps' : 'min');
export const amountText = (v: number, m: Measure, unit: WeightUnit): string => `${amountNumber(v, m, unit)} ${measureName(m, unit)}`;

export const weightNumber = (l: LoggedSet, unit: WeightUnit): string =>
  one(l.lb === null ? 0 : l.enteredUnit === 'bw' ? fromPounds(l.lb, unit) : displayWeight({ lb: l.lb, enteredValue: l.enteredValue, enteredUnit: l.enteredUnit }, unit));

/** "205 × 6", "22 reps", or a cardio row's time, distance and calories. */
export function setText(x: SumSet, unit: WeightUnit): string {
  if (x.log.cardio) return cardioText(x.log.cardio);
  return x.log.lb === null || x.log.enteredUnit === 'bw' ? `${x.log.reps} reps` : `${weightNumber(x.log, unit)} × ${x.log.reps}`;
}

export interface RecordText {
  /** The number alone, for large type: "205", "22", "32:10". */
  big: string;
  /** What goes with it, smaller: "× 6", "reps", "mi". */
  small: string;
  /** The whole of it: "205 lb × 6". */
  value: string;
  label: string;
  /** "was 200 lb", or "First at this rep range". */
  was: string;
  /** "+5 lb"; empty with nothing beaten. */
  plus: string;
}

export function recordText(e: SumExercise, x: SumSet, unit: WeightUnit): RecordText {
  const r = x.record!;
  const l = x.log;
  if (l.cardio) {
    const c = l.cardio;
    const type = r.type as CardioRecordType;
    if (type === 'longest_distance' && c.distance !== null && c.distanceUnit) {
      const per = (metres(1, c.distanceUnit) ?? 1);
      const now = one(c.distance);
      const old = r.was === null ? null : r.was / per;
      return { big: now, small: c.distanceUnit, value: `${now} ${c.distanceUnit}`, label: r.label, was: old === null ? 'First distance logged' : `was ${one(old)} ${c.distanceUnit}`, plus: old === null || one(c.distance - old) === '0' ? '' : `+${one(c.distance - old)} ${c.distanceUnit}` };
    }
    if (type === 'most_calories' && c.calories !== null) {
      return { big: whole(c.calories), small: 'kcal', value: `${whole(c.calories)} kcal`, label: r.label, was: r.was === null ? 'First calories logged' : `was ${whole(r.was)} kcal`, plus: r.was === null ? '' : `+${whole(c.calories - r.was)} kcal` };
    }
    return { big: timeText(c.seconds), small: '', value: timeText(c.seconds), label: r.label, was: r.was === null ? 'First time logged' : `was ${timeText(r.was)}`, plus: r.was === null ? '' : `+${timeText(c.seconds - r.was)}` };
  }
  if (r.type === 'most_reps' || l.lb === null) {
    return { big: String(l.reps), small: 'reps', value: `${l.reps} reps`, label: r.label, was: r.was === null ? 'First reps logged' : `was ${r.was}`, plus: r.was === null ? '' : `+${l.reps - r.was} reps` };
  }
  const n = weightNumber(l, unit);
  const help = e.assisted ? ' help' : '';
  const diff = r.was === null ? 0 : fromPounds(Math.abs(l.lb - r.was), unit);
  return {
    big: n, small: `× ${l.reps}`, value: `${n} ${unit}${help} × ${l.reps}`, label: r.label,
    was: r.was === null ? 'First at this rep range' : `was ${one(fromPounds(r.was, unit))} ${unit}${help}`,
    plus: r.was === null || diff === 0 ? '' : e.assisted ? `${one(diff)} ${unit} less help` : `+${one(diff)} ${unit}`,
  };
}

export interface Win {
  kind: 'record' | 'full' | 'pace' | 'up' | 'start';
  title: string;
  short: string;
  big: string;
  value: string;
  note: string;
  was: string;
}

/** What the workout earned, best first. Never empty for a workout with a set in it. */
export function wins(d: Summary, unit: WeightUnit): Win[] {
  const out: Win[] = d.records.map((e) => {
    const r = recordText(e, e.record!, unit);
    return { kind: 'record', title: e.name, short: e.short, big: r.big, value: r.value, note: r.label, was: r.was };
  });
  if (d.full) out.push({ kind: 'full', title: 'Every set done', short: 'All sets', big: `${d.done}/${d.planned}`, value: `${d.done} of ${d.planned}`, note: 'Nothing left on the plan', was: '' });
  if (d.efficiency !== null && d.efficiency > 100) out.push({ kind: 'pace', title: 'Ahead of the clock', short: 'Fast', big: `${d.efficiency}%`, value: `${d.efficiency}%`, note: 'Quicker than the time allowed', was: '' });
  for (const e of d.did) {
    if (e.record || e.up === null || e.up <= 0) continue;
    const n = gapNumber(e.up, e.measure, unit);
    if (n === '0') continue;
    out.push({ kind: 'up', title: e.name, short: e.short, big: `+${n}`, value: `+${n} ${measureName(e.measure, unit)}`, note: 'More than last time', was: '' });
  }
  if (d.first) out.push({ kind: 'start', title: 'Your first numbers', short: 'First', big: String(d.done), value: plural(d.done, 'set'), note: 'Next time, every one is a number to beat', was: '' });
  if (!out.length) out.push({ kind: 'start', title: 'You trained today', short: 'Trained', big: String(d.done), value: plural(d.done, 'set'), note: 'They all count', was: '' });
  return out;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** One line comparing the workout with last time, or saying why it cannot. */
export function lastLine(d: Summary, unit: WeightUnit): string {
  if (d.first) return d.did.length === 1 ? 'Your first time with this exercise' : 'Your first time with these exercises';
  if (d.done < d.planned) return `${d.done} of ${d.planned} planned sets`;
  if (d.lastTotal === null) return `${plural(d.did.length, 'exercise')}, ${plural(d.done, 'set')}`;
  const diff = d.total - d.lastTotal;
  const gap = gapNumber(Math.abs(diff), d.measure, unit);
  if (gap === '0') return 'Level with last time';
  return `${gap} ${measureName(d.measure, unit)} ${diff > 0 ? 'more than' : 'under'} last time`;
}

export const headline = (d: Summary): string =>
  d.records.length ? plural(d.records.length, 'new record') : d.first ? 'First numbers in' : d.full ? 'Every set done' : `${plural(d.done, 'set')} logged`;

/** The workout's small print: time, efficiency (when there is one) and sets. */
export const smallPrint = (d: Summary): string[] =>
  [mmss(d.seconds), d.efficiency === null ? null : `${d.efficiency}% efficiency`, `${d.done} of ${plural(d.planned, 'set')}`].filter((x): x is string => x !== null);
