/**
 * Repeatable randomness: the same seed gives the same series on the server and in every browser (whole-number
 * maths only), so a round, a printed worksheet or a burst of confetti looks the same each time it is drawn.
 */

/** A series of numbers in [0, 1) from a seed (mulberry32). */
export function seededRandom(seed: number) {
  let a = Math.floor(seed) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** The list in an order that stays the same for the same seed (Fisher–Yates on seededRandom). */
export function seededShuffle<T>(list: readonly T[], seed: number): T[] {
  const out = [...list];
  const next = seededRandom(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
