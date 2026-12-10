/**
 * Dots and Boxes: a grid of rows x cols boxes. A turn draws one line between two neighbouring dots; a player who closes
 * a box (draws its fourth side) owns it and draws again. When every line is drawn, more boxes win.
 *
 * Lines are named "h:r:c" (the top side of box r,c; r runs to rows, for the bottom edge) and "v:r:c" (the side of
 * box r,c that comes first in the reading direction; c runs to cols). Pure functions, so the rules are tested.
 */
import type { Difficulty, Player } from "./boards";

export type Dots = { rows: number; cols: number; lines: Record<string, Player>; boxes: Record<string, Player> };

export const emptyDots = (rows: number, cols: number): Dots => ({ rows, cols, lines: {}, boxes: {} });

/** Every line of the board, row by row. */
export function allLines(rows: number, cols: number): string[] {
  const out: string[] = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) out.push(`h:${r}:${c}`);
    if (r < rows) for (let c = 0; c <= cols; c++) out.push(`v:${r}:${c}`);
  }
  return out;
}

/** The four sides of box r,c: top, bottom, first, last (in the reading direction). */
export const sidesOf = (r: number, c: number) => [`h:${r}:${c}`, `h:${r + 1}:${c}`, `v:${r}:${c}`, `v:${r}:${c + 1}`];

/** The boxes (one or two) that a line is a side of. */
export function boxesBy(g: Dots, line: string): [number, number][] {
  const [kind, rs, cs] = line.split(":");
  const r = Number(rs);
  const c = Number(cs);
  const near: [number, number][] =
    kind === "h"
      ? [
          [r - 1, c],
          [r, c],
        ]
      : [
          [r, c - 1],
          [r, c],
        ];
  return near.filter(([y, x]) => y >= 0 && y < g.rows && x >= 0 && x < g.cols);
}

const drawn = (g: Dots, r: number, c: number) => sidesOf(r, c).filter((l) => g.lines[l]).length;

/** Draw a line for `p`: the boxes it closes become theirs. `closed` says how many (and so whether `p` goes again). */
export function drawLine(g: Dots, line: string, p: Player): { g: Dots; closed: number } {
  if (g.lines[line]) return { g, closed: 0 };
  const next: Dots = { ...g, lines: { ...g.lines, [line]: p }, boxes: { ...g.boxes } };
  let closed = 0;
  for (const [r, c] of boxesBy(next, line))
    if (drawn(next, r, c) === 4) {
      next.boxes[`${r}:${c}`] = p;
      closed++;
    }
  return { g: next, closed };
}

export const boxCount = (g: Dots, p: Player) => Object.values(g.boxes).filter((q) => q === p).length;

/** The winner once every line is drawn ("draw" on equal boxes), or null while the game goes on. */
export function dotsResult(g: Dots): { winner: Player } | "draw" | null {
  if (Object.keys(g.lines).length < allLines(g.rows, g.cols).length) return null;
  const x = boxCount(g, "x");
  const o = boxCount(g, "o");
  return x === o ? "draw" : { winner: x > o ? "x" : "o" };
}

const pickAny = <T>(xs: T[], rand: () => number) => xs[Math.floor(rand() * xs.length)];

/**
 * The computer's line. "easy": any free line. "smart": close a box when it can; else draw a line that gives no box
 * away (leaves no box with three sides); else the line that gives away the fewest boxes.
 */
export function dotsMove(g: Dots, level: Difficulty, rand = Math.random): string {
  const free = allLines(g.rows, g.cols).filter((l) => !g.lines[l]);
  if (level === "easy") return pickAny(free, rand);
  const closing = free.filter((l) => boxesBy(g, l).some(([r, c]) => drawn(g, r, c) === 3));
  if (closing.length) return pickAny(closing, rand);
  const givesAway = (l: string) => boxesBy(g, l).filter(([r, c]) => drawn(g, r, c) === 2).length;
  const safe = free.filter((l) => givesAway(l) === 0);
  if (safe.length) return pickAny(safe, rand);
  const least = Math.min(...free.map(givesAway));
  return pickAny(
    free.filter((l) => givesAway(l) === least),
    rand,
  );
}
