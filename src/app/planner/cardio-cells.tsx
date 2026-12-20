'use client';
import { useEffect, useState } from 'react';
import { DISTANCE_UNITS, cardioPlanProblem, type CardioPlan, type DistanceUnit } from '@/rules/cardio';
import { NumCell } from './fields';

// A cardio row's plan in the planner (stage 5D): minutes always, with distance
// (and its unit) and calories optional. Each box saves the whole plan, which is
// what a workout row and a campaign day's change both hold.
export function CardioPlanCells({ plan: given, label, onSave }: { plan: CardioPlan; label: string; onSave: (p: CardioPlan) => void | Promise<void> }) {
  const [unit, setUnit] = useState<DistanceUnit>(given.distanceUnit ?? 'km');
  useEffect(() => { if (given.distanceUnit) setUnit(given.distanceUnit); }, [given.distanceUnit]);
  // The plan as last saved from these boxes, until the screen's reload brings the saved one back.
  // A second box saved before that reload builds on it, so it never puts back the value the first
  // box just changed (for example a distance lost when calories was cleared right after it).
  // Compared by value: the screen may hand over an equal plan as a new object on every redraw.
  const [plan, setPlan] = useState(given);
  const givenKey = JSON.stringify(given);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setPlan(given); }, [givenKey]);
  const save = (p: CardioPlan) => {
    if (cardioPlanProblem(p)) return undefined;
    setPlan(p);
    return onSave(p);
  };
  return (
    <div className="row tight cardio-cells">
      <NumCell value={plan.minutes} label={`Minutes of ${label}`} min={1} max={240} onSave={(v) => save({ ...plan, minutes: v ?? plan.minutes })} />
      <span className="muted">min</span>
      <NumCell value={plan.distance} blank placeholder="distance" label={`Distance of ${label}`} min={0.01} max={100000} step={0.01} width={80}
        onSave={(v) => save({ ...plan, distance: v, distanceUnit: v === null ? null : unit })} />
      <select aria-label={`Distance unit of ${label}`} value={unit} onChange={(e) => {
        const u = e.target.value as DistanceUnit;
        setUnit(u);
        if (plan.distance !== null) void save({ ...plan, distanceUnit: u });
      }}>
        {DISTANCE_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
      </select>
      <NumCell value={plan.calories} blank placeholder="kcal" label={`Calories of ${label}`} min={1} max={10000} width={70}
        onSave={(v) => save({ ...plan, calories: v === null ? null : Math.round(v) })} />
      <span className="muted">kcal</span>
    </div>
  );
}
