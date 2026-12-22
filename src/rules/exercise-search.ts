// The planner's exercise search (fix-order item 10): which exercises a typed
// search shows, and how each is written in the list. Pure code, no screens.

export interface PickableExercise { id: string; name: string; is_cardio?: boolean | null; archived_at?: string | null }

/** An exercise as the list writes it: a heart before cardio, "(archived)" after an archived one. */
export const exerciseLabel = (x: PickableExercise): string =>
  `${x.is_cardio ? '♥ ' : ''}${x.name}${x.archived_at ? ' (archived)' : ''}`;

const words = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean);

/**
 * The exercises a search shows. Every word typed must appear in the name, in
 * any order and in any capitals ("press bench" finds "Barbell Bench Press"); a
 * blank search shows everything. Names that start with what was typed come
 * first, then names that start with its first word; the rest keep the order given (the library's, by name).
 */
export function filterExercises<T extends PickableExercise>(list: T[], query: string): T[] {
  const w = words(query);
  if (!w.length) return list;
  const phrase = w.join(' ');
  const hits = list.filter((x) => { const n = x.name.toLowerCase(); return w.every((t) => n.includes(t)); });
  const tier = (x: T) => { const n = x.name.toLowerCase(); return n.startsWith(phrase) ? 0 : n.startsWith(w[0]) ? 1 : 2; };
  return hits.map((x, i) => ({ x, i, t: tier(x) })).sort((a, b) => a.t - b.t || a.i - b.i).map((h) => h.x);
}
