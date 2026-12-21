// Which links the Admin page shows (spec Section 5, "Admin"): every waiting
// (still usable) link, plus the most recent others. The rest are older and
// stay behind "Show older links".

/** How many used, expired and cancelled links show before "Show older links". */
export const RECENT_OTHER_LINKS = 5;

/** Splits links into those shown at first and those kept behind the button, newest first. */
export function splitLinks<T extends { state: string; created_at: string }>(links: T[]): { shown: T[]; older: T[] } {
  const newestFirst = [...links].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  let others = 0;
  const shown: T[] = [];
  const older: T[] = [];
  for (const l of newestFirst) {
    if (l.state === 'waiting' || others++ < RECENT_OTHER_LINKS) shown.push(l);
    else older.push(l);
  }
  return { shown, older };
}
