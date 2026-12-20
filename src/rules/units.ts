// Units: weights are stored in pounds (spec rule 4). Each weight is typed in
// its exercise's own unit (Enter in); everything shown afterward is in the
// account's Show weights in unit (Nate, 20 Dec). Shared by the phone, the
// planner and the server.

import { isNetworkFailure } from './cardio';

export const KG_PER_LB = 0.45359237;

export type WeightUnit = 'lb' | 'kg';
export type ExerciseUnit = WeightUnit | 'bw';

/**
 * The unit a weight is typed in for an exercise: its Enter in setting (the
 * unit picked for it on the phone), else the exercise's own unit. The
 * account's Show weights in setting never changes it (spec rule 4, Nate,
 * 20 Dec). The phone's workout screen and the planner's weight boxes both use it.
 */
export function entryUnit(exerciseUnit: ExerciseUnit, chosen?: WeightUnit | null): ExerciseUnit {
  if (exerciseUnit === 'bw') return 'bw';
  return chosen ?? exerciseUnit;
}

/**
 * The unit of a planner weight box (a set or a planned weight, never body
 * weight): the exercise's entry unit, or `otherwise` for a body-weight
 * exercise that carries a weight anyway.
 */
export function boxUnit(exerciseUnit: ExerciseUnit, chosen: WeightUnit | null | undefined, otherwise: WeightUnit): WeightUnit {
  const u = entryUnit(exerciseUnit, chosen);
  return u === 'bw' ? otherwise : u;
}

/** What a weight box shows: the value as typed when it was typed in this unit, else the pounds in this unit. */
export function boxValue(lb: number, typed: { value: number | null; unit: string | null }, unit: WeightUnit): number {
  return typed.unit === unit && typed.value !== null ? typed.value : fromPounds(lb, unit);
}

/** Rounds to 3 decimals, the precision the database stores pounds at. */
export function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** Converts a typed value to the pounds value that is stored. 27.5 kg -> 60.627 lb. */
export function toPounds(value: number, unit: WeightUnit): number {
  if (!Number.isFinite(value) || value < 0) throw new RangeError('A weight must be zero or more');
  return round3(unit === 'lb' ? value : value / KG_PER_LB);
}

/** Pounds shown in another unit, to one decimal. 60 lb -> 27.2 kg. */
export function fromPounds(lb: number, unit: WeightUnit): number {
  const v = unit === 'lb' ? lb : lb * KG_PER_LB;
  return Math.round(v * 10) / 10;
}

/**
 * A workout's volume as text in the account's totals unit (Settings), whole
 * numbers: 1234.5 lb -> "1,235 lb"; the same in kilograms -> "560 kg".
 */
export function totalText(lb: number, unit: WeightUnit): string {
  return `${Math.round(unit === 'kg' ? lb * KG_PER_LB : lb).toLocaleString('en-US')} ${unit}`;
}

export interface StoredWeight {
  lb: number;
  enteredValue: number;
  enteredUnit: WeightUnit;
}

/**
 * The number to show for a stored weight in a chosen unit. A weight shown in
 * the unit it was typed in shows exactly as typed; otherwise it is converted
 * to one decimal (spec Section 3, Units).
 */
export function displayWeight(w: StoredWeight, unit: WeightUnit): number {
  return w.enteredUnit === unit ? w.enteredValue : fromPounds(w.lb, unit);
}

/** Text for a weight, for example "27.5 kg" or "1 BW". */
export function formatWeight(w: StoredWeight | null, unit: ExerciseUnit): string {
  if (unit === 'bw' || w === null) return '1 BW';
  const n = displayWeight(w, unit);
  return `${Number.isInteger(n) ? n : n.toFixed(1).replace(/\.0$/, '')} ${unit}`;
}

/**
 * What logging a weight box stores. If the box still holds a converted or
 * seeded value the user did not change, the original pounds value is kept,
 * so a unit switch alone never changes a weight (spec Section 10).
 */
export function weightToStore(
  boxValue: number,
  boxUnit: WeightUnit,
  untouchedOriginal: StoredWeight | null,
): StoredWeight {
  if (untouchedOriginal && displayWeight(untouchedOriginal, boxUnit) === boxValue) {
    return untouchedOriginal.enteredUnit === boxUnit
      ? untouchedOriginal
      : { lb: untouchedOriginal.lb, enteredValue: boxValue, enteredUnit: boxUnit };
  }
  return { lb: toPounds(boxValue, boxUnit), enteredValue: boxValue, enteredUnit: boxUnit };
}

/** Steps: 5 in the selected unit for weight, never below 0. */
export function stepWeight(value: number, direction: 1 | -1): number {
  return Math.max(0, Math.round((value + 5 * direction) * 1000) / 1000);
}

/** Steps: 1 for reps, never below 1. */
export function stepReps(value: number, direction: 1 | -1): number {
  return Math.max(1, Math.round(value) + direction);
}

/**
 * The plain words when the Show: lb | kg toggle could not save (fresh check,
 * 20 Dec): no connection is said as such, never the browser's own text.
 */
export function unitNotSaved(message: string): string {
  return isNetworkFailure(message) ? 'Not saved: no connection. Try again when you have signal.' : 'Not saved. Try again.';
}
