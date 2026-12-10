/**
 * Word search over the page's own words: the words are hidden in a square of letters, across (in the reading
 * direction) or down, and the rest is filled with letters from the same words. The grid shows bare letters, as
 * printed word searches do; the list beside it shows each word as the book writes it.
 */
export type Placed = { id: string; cells: number[] };
export type Search = { size: number; letters: string[]; words: Placed[] };

// Vowel signs, Qur'anic marks and the tatweel are not letters of the grid.
const MARKS = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff\u0640\s]/g;

/** The letters of a word as the grid shows them: no vowels or marks, and the wasla alif as a plain alif. */
export const bareLetters = (text: string) => [...text.replace(MARKS, "").replace(/\u0671/g, "\u0627")];

/**
 * Hide each word (its letters) in a size x size grid, across or down, letting words cross on a shared letter.
 * A word that finds no place after many tries is left out (the caller lists only the words placed).
 */
export function buildSearch(words: { id: string; letters: string[] }[], size: number, rand = Math.random): Search {
  const letters: (string | null)[] = Array(size * size).fill(null);
  const placed: Placed[] = [];
  for (const w of words) {
    const len = w.letters.length;
    if (len < 2 || len > size) continue;
    for (let tries = 0; tries < 200; tries++) {
      const down = rand() < 0.5;
      const r = Math.floor(rand() * (down ? size - len + 1 : size));
      const c = Math.floor(rand() * (down ? size : size - len + 1));
      const cells = w.letters.map((_, k) => (down ? (r + k) * size + c : r * size + c + k));
      if (cells.every((i, k) => letters[i] === null || letters[i] === w.letters[k])) {
        cells.forEach((i, k) => (letters[i] = w.letters[k]));
        placed.push({ id: w.id, cells });
        break;
      }
    }
  }
  // Each of the page's letters as likely as any other, so a common one (the alif) does not fill the grid.
  const pool = [...new Set(words.flatMap((w) => w.letters))];
  return {
    size,
    letters: letters.map((l) => l ?? pool[Math.floor(rand() * pool.length)]),
    words: placed,
  };
}

/** The cells from one cell to another along a row or a column (either way), or null for any other pair. */
export function lineBetween(size: number, a: number, b: number): number[] | null {
  const [ra, ca, rb, cb] = [Math.floor(a / size), a % size, Math.floor(b / size), b % size];
  if (ra !== rb && ca !== cb) return null;
  const step = ra === rb ? (cb > ca ? 1 : -1) : rb > ra ? size : -size;
  const out = [a];
  while (out[out.length - 1] !== b) out.push(out[out.length - 1] + step);
  return out;
}

/** The hidden word that a picked line spells (read either way), if any. */
export function wordAt(s: Search, line: number[]): Placed | undefined {
  const key = (cells: number[]) => cells.join(",");
  const there = key(line);
  const back = key([...line].reverse());
  return s.words.find((w) => key(w.cells) === there || key(w.cells) === back);
}
