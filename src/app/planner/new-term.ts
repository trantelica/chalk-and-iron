import { browserClient } from '@/lib/supabase/browser';
import { capitalizeName } from '@/rules/capitalize';
import { nameTaken } from '@/rules/vocabulary';
import { plainError, type Term } from './planner-data';

// The "New…" choice at the end of a muscle group, focus or equipment picker
// (Nate, 4 Dec): asks for a name and makes the Vocabulary term in place, with
// the same insert as the Vocabulary screen. A name already in the list is selected, or, if archived, explained.
export const NEW_TERM = '__new__';

const ASK: Record<Term['kind'], string> = { focus: 'New focus value', muscle_group: 'New muscle group', equipment: 'New equipment value' };

export async function addTermInPlace(
  userId: string, terms: Term[], kind: Term['kind'], parent: string | null,
): Promise<{ id: string } | { error: string } | null> {
  const typed = window.prompt(ASK[kind]);
  if (!typed?.trim()) return null;
  const name = capitalizeName(typed);
  const sib = terms.filter((x) => x.kind === kind && x.parent_id === parent);
  // A name already in the list is not made twice (the database keeps names unique, ignoring capitals): a live one is
  // selected as it is, an archived one is explained, since the pickers do not show it (review, 5 Dec).
  if (nameTaken(name, sib)) {
    const same = sib.find((x) => x.name.trim().toLowerCase() === name.trim().toLowerCase())!;
    return same.archived_at
      ? { error: `"${same.name}" is archived. Restore it on the Vocabulary screen to use it.` }
      : { id: same.id };
  }
  const order = Math.max(0, ...sib.map((s) => s.sort_order)) + 1;
  const r = await browserClient().from('vocabulary_terms')
    .insert({ user_id: userId, kind, name: name.trim(), parent_id: parent, sort_order: order }).select('id').single();
  if (r.error) return { error: plainError(r.error.message) };
  return { id: r.data.id as string };
}
