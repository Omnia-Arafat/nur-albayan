import type { Difficulty, Player } from "./boards";

/**
 * Mancala (the Kalah rules): two rows of six pits and a store at each end. A player picks one of their pits and
 * sows its seeds one by one around the board (skipping the other side's store). Ending in one's own store plays
 * again; ending in one's own empty pit takes that seed and the seeds of the pit facing it. When one row is empty,
 * each side keeps what is left in its own row, and the fuller store wins.
 *
 * The board is 14 numbers: the child's pits 0-5 and store 6, the other side's pits 7-12 and store 13.
 */
export type Mancala = number[];
export const STORE: Record<Player, number> = { x: 6, o: 13 };
export const pitsOf = (p: Player) => (p === "x" ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]);
/** The pit across the board (pit 0 faces pit 12). */
export const opposite = (i: number) => 12 - i;

export const emptyMancala = (seeds: number): Mancala =>
  Array.from({ length: 14 }, (_, i) => (i === 6 || i === 13 ? 0 : seeds));

export const legalPits = (b: Mancala, p: Player) => pitsOf(p).filter((i) => b[i] > 0);

export type Sowing = { b: Mancala; extra: boolean; took: number; last: number };

/** Sow pit `pit` for `p`; at the end of the game the rows are swept into the stores. */
export function sow(board: Mancala, p: Player, pit: number): Sowing {
  const b = [...board];
  let seeds = b[pit];
  b[pit] = 0;
  let i = pit;
  const skip = STORE[p === "x" ? "o" : "x"];
  while (seeds > 0) {
    i = (i + 1) % 14;
    if (i === skip) continue;
    b[i]++;
    seeds--;
  }
  let took = 0;
  if (pitsOf(p).includes(i) && b[i] === 1 && b[opposite(i)] > 0) {
    took = b[opposite(i)] + 1;
    b[STORE[p]] += took;
    b[i] = 0;
    b[opposite(i)] = 0;
  }
  if (pitsOf("x").every((j) => b[j] === 0) || pitsOf("o").every((j) => b[j] === 0))
    for (const side of ["x", "o"] as const)
      for (const j of pitsOf(side)) {
        b[STORE[side]] += b[j];
        b[j] = 0;
      }
  return { b, extra: i === STORE[p] && !over(b), took, last: i };
}

/**
 * The boards a sowing passes through, for showing it seed by seed: the pit emptied, then one seed more in each pit
 * it reaches. The capture and the end-of-game sweep are not in it; the last board shown is `sow(...).b`.
 */
export function sowSteps(board: Mancala, p: Player, pit: number): { b: Mancala; at: number }[] {
  const b = [...board];
  let seeds = b[pit];
  b[pit] = 0;
  const steps = [{ b: [...b], at: pit }];
  let i = pit;
  const skip = STORE[p === "x" ? "o" : "x"];
  while (seeds > 0) {
    i = (i + 1) % 14;
    if (i === skip) continue;
    b[i]++;
    seeds--;
    steps.push({ b: [...b], at: i });
  }
  return steps;
}

const over = (b: Mancala) => [...pitsOf("x"), ...pitsOf("o")].every((j) => b[j] === 0);

export function mancalaResult(b: Mancala): { winner: Player } | "draw" | null {
  if (!over(b)) return null;
  return b[6] === b[13] ? "draw" : { winner: b[6] > b[13] ? "x" : "o" };
}

/**
 * The computer's pit (it plays "o"). Easy: any pit. Smart: a pit that plays again if there is one (the one
 * nearest its store first, so the others can follow), else the pit that leaves it furthest ahead once the child
 * has made its best answer.
 */
export function mancalaMove(b: Mancala, level: Difficulty, rand = Math.random): number {
  const moves = legalPits(b, "o");
  if (level === "easy") return moves[Math.floor(rand() * moves.length)];
  const again = moves.filter((i) => sow(b, "o", i).extra);
  if (again.length) return again[again.length - 1];
  const lead = (x: Mancala) => x[13] - x[6];
  let best = moves[0];
  let bestScore = -Infinity;
  for (const i of moves) {
    const after = sow(b, "o", i).b;
    const replies = legalPits(after, "x");
    const score = replies.length ? Math.min(...replies.map((j) => lead(sow(after, "x", j).b))) : lead(after);
    if (score > bestScore) [best, bestScore] = [i, score];
  }
  return best;
}
