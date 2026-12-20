'use client';
import { useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { unitNotSaved, type WeightUnit } from '@/rules/units';

// "Show: lb | kg" at the point of use (Nate, 18 Dec 2026): on the phone's Stats
// and workout-complete screens and in the planner's History and exercise panel.
// It is not a setting of its own. It reads and writes the one account setting,
// Settings > "Show weights in" (`profiles.totals_unit`), saved the way Settings
// saves it (a connection is needed; if it fails the choice goes back and says so).
// The caller shows the new unit at once through onChange.
export function ShowUnitToggle({ unit, userId, onChange }: { unit: WeightUnit; userId: string; onChange: (u: WeightUnit) => void }) {
  const [error, setError] = useState('');
  async function pick(u: WeightUnit) {
    if (u === unit) return;
    const before = unit;
    setError('');
    onChange(u);
    try {
      const r = await browserClient().from('profiles').update({ totals_unit: u }).eq('id', userId);
      if (r.error) { onChange(before); console.error(r.error.message); setError(unitNotSaved(r.error.message)); }
    } catch (e) {
      onChange(before);
      console.error(e);
      setError(unitNotSaved((e as Error).message ?? ''));
    }
  }
  return (
    <div className="show-unit">
      <div className="row tight" role="group" aria-label="Show weights in">
        <span className="lab">Show</span>
        {(['lb', 'kg'] as const).map((u) => (
          <button key={u} type="button" className={`btn small ${unit === u ? 'selected' : ''}`} aria-pressed={unit === u} onClick={() => void pick(u)}>{u}</button>
        ))}
      </div>
      {error && <div className="error small-text" role="alert">{error}</div>}
    </div>
  );
}
