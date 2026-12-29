// The muscle map's words, and which figure (front or back) each is written beside.
import type { Muscle } from './body';

export const MUSCLE_LABEL: Record<Muscle, { text: string; back: boolean }> = {
  glutes: { text: 'Glutes', back: true }, quads: { text: 'Quads', back: false }, adductors: { text: 'Inner thighs', back: false },
  hamstrings: { text: 'Hamstrings', back: true }, calves: { text: 'Calves', back: true }, shins: { text: 'Shins', back: false },
  abs: { text: 'Abs', back: false }, obliques: { text: 'Side abs', back: false }, 'lower back': { text: 'Lower back', back: true },
  lats: { text: 'Lats', back: true }, 'mid back': { text: 'Mid back', back: true }, 'rear shoulder': { text: 'Rear shoulders', back: true },
  traps: { text: 'Traps', back: true }, chest: { text: 'Chest', back: false }, 'front shoulder': { text: 'Front shoulders', back: false },
  'side shoulder': { text: 'Side shoulders', back: false }, biceps: { text: 'Biceps', back: false }, triceps: { text: 'Triceps', back: true },
  forearms: { text: 'Forearms', back: false },
};

type Rowed<T> = (T & { row: number })[];
const stacked = <T extends { y: number }>(spots: T[], gap: number): Rowed<T> => {
  let prev = -Infinity;
  return spots.map((s) => { prev = Math.max(s.y, prev + gap); return { ...s, row: prev }; });
};
/**
 * Labels in one column at `edge`, top to bottom, each level with its muscle unless that would crowd the one
 * above. Two neighbors change places when their lines to the muscles would cross.
 */
export function spread<T extends { x: number; y: number }>(spots: T[], gap: number, edge: number): Rowed<T> {
  let rows = stacked([...spots].sort((a, b) => a.y - b.y), gap);
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [rows[i - 1], rows[i]];
    const near = Math.abs(a.x - edge) < Math.abs(b.x - edge) ? a.x : b.x;
    const heightOf = (s: Rowed<T>[number]) => s.row + ((s.y - s.row) * (near - edge)) / (s.x - edge);
    if (heightOf(a) > heightOf(b)) rows = stacked(rows.map((s, j) => (j === i - 1 ? b : j === i ? a : s)), gap);
  }
  return rows;
}

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/**
 * The lit muscles' two colors from the chosen accent: the accent itself, and a
 * paler one for the muscles that help. A white or gray accent (Liquid Color's
 * own) would look unlit, so then the reviewed colors stay.
 */
export function litColors(accent: string, own: { main: string; help: string; line: string }): { main: string; help: string } {
  if (!/^#[0-9a-f]{6}$/i.test(accent)) return own;
  const a = hex(accent);
  if (Math.max(...a) - Math.min(...a) < 60) return own;
  const l = hex(own.line);
  return { main: accent, help: '#' + a.map((v, i) => Math.round(v * 0.45 + l[i] * 0.55).toString(16).padStart(2, '0')).join('') };
}
