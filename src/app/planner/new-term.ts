import { browserClient } from '@/lib/supabase/browser';
import { nameTaken } from '@/rules/vocabulary';
import { plainError, type Term } from './planner-data';

// The "New…" choice at the end of a muscle group, focus or equipment picker
// (Nate, 4 Dec): asks for a name and makes the Vocabulary term in place, with
// the same insert and duplicate-name rule as the Vocabulary screen.
export const NEW_TERM = '__new__';

const ASK: Record<Term['kind'], string> = { focus: 'New focus value', muscle_group: 'New muscle group', equipment: 'New equipment value' };

export async function addTermInPlace(
  userId: string, terms: Term[], kind: Term['kind'], parent: string | null,
): Promise<{ id: string } | { error: string } | null> {
  const name = window.prompt(ASK[kind]);
  if (!name?.trim()) return null;
  const sib = terms.filter((x) => x.kind === kind && x.parent_id === parent);
  if (nameTaken(name, sib)) return { error: `"${name.trim()}" is already in this list.` };
  const order = Math.max(0, ...sib.map((s) => s.sort_order)) + 1;
  const r = await browserClient().from('vocabulary_terms')
    .insert({ user_id: userId, kind, name: name.trim(), parent_id: parent, sort_order: order }).select('id').single();
  if (r.error) return { error: plainError(r.error.message) };
  return { id: r.data.id as string };
}
