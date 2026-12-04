'use client';
import { useState } from 'react';
import { cardioLogProblem, DISTANCE_UNITS, type CardioLog, type DistanceUnit } from '@/rules/cardio';

// The boxes of a cardio log (stage 5D): minutes, with distance (and its unit)
// and calories optional. Used by the Cardio screen, the cardio row in a
// workout and the edit of a logged cardio row, so they behave the same.

export function useCardioFields(start: CardioLog | null, defaultUnit: DistanceUnit = 'km') {
  const [minutes, setMinutes] = useState(start ? String(Math.round((start.seconds / 60) * 100) / 100) : '');
  const [distance, setDistance] = useState(start?.distance == null ? '' : String(start.distance));
  const [unit, setUnit] = useState<DistanceUnit>(start?.distanceUnit ?? defaultUnit);
  const [calories, setCalories] = useState(start?.calories == null ? '' : String(start.calories));
  const log: CardioLog = {
    seconds: Math.round(Number(minutes) * 60),
    distance: distance.trim() === '' ? null : Number(distance),
    distanceUnit: distance.trim() === '' ? null : unit,
    calories: calories.trim() === '' ? null : Math.round(Number(calories)),
  };
  const problem = minutes.trim() === '' ? 'Enter the minutes.' : cardioLogProblem(log);
  const reset = (l: CardioLog | null) => {
    setMinutes(l ? String(Math.round((l.seconds / 60) * 100) / 100) : '');
    setDistance(l?.distance == null ? '' : String(l.distance));
    setUnit(l?.distanceUnit ?? defaultUnit);
    setCalories(l?.calories == null ? '' : String(l.calories));
  };
  const fields = (
    <>
      <div className="entry-col">
        <span className="lab">Minutes</span>
        <input className="num" inputMode="decimal" aria-label="Minutes" value={minutes} onChange={(ev) => setMinutes(ev.target.value.replace(/[^0-9.]/g, ''))} />
      </div>
      <div className="entry-col">
        <span className="lab">Calories (optional)</span>
        <input className="num" inputMode="numeric" aria-label="Calories" value={calories} onChange={(ev) => setCalories(ev.target.value.replace(/[^0-9]/g, ''))} />
      </div>
      <div className="entry-col wide">
        <span className="lab">Distance (optional)</span>
        <div className="row tight">
          <input className="num" inputMode="decimal" aria-label="Distance" value={distance} onChange={(ev) => setDistance(ev.target.value.replace(/[^0-9.]/g, ''))} />
          {DISTANCE_UNITS.map((u) => (
            <button key={u} type="button" aria-label={`Unit ${u}`} aria-pressed={unit === u} className={`btn small ${unit === u ? 'selected' : ''}`} onClick={() => setUnit(u)}>{u}</button>
          ))}
        </div>
      </div>
    </>
  );
  return { fields, log, problem, reset };
}
