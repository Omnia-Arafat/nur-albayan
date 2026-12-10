/**
 * Splits a written Arabic word into the syllables a teacher spells it by (التهجئة): a letter with its short
 * vowel opens a syllable, and a letter with sukun, a long-vowel letter after its vowel, or a silent letter
 * closes the one before it. So كَتَبْتُ is كَ · تَبْ · تُ and قَالُوا is قَا · لُوا. Each letter keeps its
 * colour role from the book, so the syllables are drawn as the book colours them.
 */

export type Run = { text: string; role: string; cellBreakAfter?: boolean };

/** Marks that ride on a letter: harakat, tanween, shadda, sukun, dagger alif and the Qur'anic small marks. */
const MARK = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff]/;
/** A short vowel (or tanween) on a letter: it opens a syllable. */
const VOWEL = /[\u064b-\u0650\u0656\u0657\u065e\u08f0-\u08f2]/;
/** Sukun, in the printed and the Qur'anic forms: the letter closes a syllable. */
const SUKUN = /[\u0652\u06e1\u06df\u06e0]/;
/** Letters that lengthen the vowel before them when they carry no vowel of their own. */
const LONG = /[\u0627\u0648\u064a\u0649\u0671\u06e5\u06e6]/;
/** A letter of the Arabic script (not a mark, a digit or punctuation). */
const LETTER = /[\u0621-\u064a\u0671-\u06d3\u06e5\u06e6\u06fa-\u06fc]/;
/** The tatweel, a space or a mark with no letter: kept with whatever is next to it. */
const JOIN = /[\u0640]/;

type Letter = { chars: { ch: string; role: string }[]; base: string; marks: string };

const letters = (runs: Run[]): Letter[] => {
  const out: Letter[] = [];
  for (const r of runs)
    for (const ch of Array.from(r.text)) {
      const last = out.at(-1);
      if (last && (MARK.test(ch) || JOIN.test(ch))) {
        last.chars.push({ ch, role: r.role });
        if (MARK.test(ch)) last.marks += ch;
      } else out.push({ chars: [{ ch, role: r.role }], base: ch, marks: "" });
    }
  return out;
};

/** Joins letters back into runs, merging neighbours of the same colour role. */
const toRuns = (ls: Letter[]): Run[] => {
  const runs: Run[] = [];
  for (const c of ls.flatMap((l) => l.chars)) {
    const last = runs.at(-1);
    if (last && last.role === c.role) last.text += c.ch;
    else runs.push({ text: c.ch, role: c.role });
  }
  return runs;
};

/** The word's syllables, each as coloured runs. Words are split at spaces; a space never starts a syllable. */
export const syllables = (runs: Run[]): Run[][] => syllableWords(runs).flat();

/** The syllables word by word (a phrase like رَكَعَ وَسَجَدَ is two words), each syllable as coloured runs. */
export function syllableWords(runs: Run[]): Run[][][] {
  const out: Letter[][] = [];
  const firsts = new Set<number>();
  let wordStart = true;
  for (const l of letters(runs)) {
    // Spaces and punctuation (a dash, an arrow, a colon) part words and are not spelled.
    if (!LETTER.test(l.base)) {
      wordStart = true;
      continue;
    }
    const current = out.at(-1);
    const opens = VOWEL.test(l.marks) || l.base === "\u0622";
    const closes =
      SUKUN.test(l.marks) || (!opens && (LONG.test(l.base) || !/[\u0621-\u064a\u0671-\u06d3]/.test(l.base)));
    // A letter with a vowel opens a syllable; one that closes (or carries no mark) joins the last one.
    if (!current || wordStart || opens || !(closes || !l.marks)) {
      if (!current || wordStart) firsts.add(out.length);
      out.push([l]);
    } else current.push(l);
    wordStart = false;
  }
  const words: Run[][][] = [];
  out.forEach((syl, i) => {
    if (firsts.has(i) || !words.length) words.push([]);
    words[words.length - 1].push(toRuns(syl));
  });
  return words;
}

/**
 * Whether a card is worth spelling: written with its vowels, and short enough (a word or a short phrase, not
 * a passage or a rule written without marks).
 */
export function spellable(runs: Run[]) {
  // Two letters set side by side to compare (page 7's "بَـ - ـنَ") are not a word to spell.
  if (runs.some((r) => r.role === "separator")) return false;
  const text = runs.map((r) => r.text).join("");
  // The same goes for a row of forms written with dashes between them (page 39's "بَ - بِ - بُ"), a word set
  // beside another to compare (page 24's "قَمَ ← قَامَ") or worked out (page 62's "بَدْدَ = بَدَّ").
  if (/\s-\s|[←→=]/.test(text)) return false;
  // A letter's forms in a strip with its picture word (pages 2-5's "بَـ ـبَـ ـبَ بَـيت").
  if (runs.some((r) => r.cellBreakAfter && /^\u0640|\u0640$/.test(r.text.trim()))) return false;
  const words = text
    .trim()
    .split(/\s+/)
    .filter((w) => LETTER.test(w));
  // Lone letters with their vowels (page 18's "زَ زِ زُ", page 3's "ـبَـ") are not words either.
  if (words.every((w) => [...w].filter((c) => c !== "\u0640" && LETTER.test(c)).length === 1)) return false;
  return VOWEL.test(text) && words.length <= 4 && syllables(runs).length > 1;
}

/** Plain text of runs. */
export const textOf = (runs: Run[]) => runs.map((r) => r.text).join("");
