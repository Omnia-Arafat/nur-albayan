/** The Arabic definite article (alif, lam), written as escapes: it is grammar, not UI text. */
const ARTICLE = "\u0627\u0644";

/**
 * The letter an avatar shows for a name: the name's own first letter, past a short title written with a dot
 * ("أ. هدى", "د. سالم", "Mr. Adam") and past the Arabic article ("المشرف" shows م, not ا).
 */
export function initialOf(name: string): string {
  const words = name.trim().split(/\s+/);
  const rest = words.length > 1 && /^\S{1,4}\.$/u.test(words[0]) ? words.slice(1) : words;
  const first = rest[0] ?? "";
  const bare = first.startsWith(ARTICLE) && Array.from(first).length > 3 ? first.slice(2) : first;
  return Array.from(bare)[0] ?? "";
}
