'use client';
import { SettingsPanel } from '@/components/settings-panel';

// Settings in the planner (spec Section 5), opened from the Menu: the same page as on the phone.
export default function PlannerSettings() {
  return (
    <>
      <div className="muted">How the app looks, what it notifies you about, and your coach link. The same page opens on the phone.</div>
      <SettingsPanel />
    </>
  );
}
