import { redirect } from 'next/navigation';

// The Plan screen is now Active (Nate, 4 Dec); an old link or bookmark lands there.
export default function OldPlan() { redirect('/planner/active'); }
