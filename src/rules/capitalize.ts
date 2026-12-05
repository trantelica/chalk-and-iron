// Names a person types get each word capitalized as they are saved (Nate, 5 Dec:
// "capitalize each word", on entry only). Used for Vocabulary terms, exercises,
// workouts and campaigns. Nothing already saved is changed, and names a coach
// sends on a card are kept as sent, so this runs only where a person types.
//
// A word is left alone when it already has a capital anywhere in it, so
// "RDL", "EZ-bar" and "iPhone" stay exactly as typed: only a word
// with no capital at all gets its first letter raised. Hyphens and
// slashes start a new word ("push-up" becomes "Push-Up"); an apostrophe does not
// ("farmer's" becomes "Farmer's"). Digits, "1.5x" and "45°" are left as they are
// because they have no first letter to raise.

/** One word, or one hyphen/slash-joined piece of it. */
function capitalizePiece(piece: string): string {
  const i = piece.search(/\p{L}/u);
  if (i !== 0) return piece; // starts with a digit or symbol ("3/4", "45°"): leave alone
  return piece.charAt(0).toUpperCase() + piece.slice(1);
}

/** The name with each word's first letter raised, and the edges trimmed. */
export function capitalizeName(name: string): string {
  return name
    .trim()
    .split(/(\s+)/)
    .map((word) => (/[A-Z]/.test(word) ? word : word.split(/([-\/])/).map(capitalizePiece).join('')))
    .join('');
}
