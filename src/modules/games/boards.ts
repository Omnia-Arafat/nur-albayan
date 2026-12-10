/**
 * Board logic and the computer player for the break games (tic-tac-toe and Connect 4), on any board size.
 * "easy" plays any free move; "smart" wins when it can, blocks the other side's win, then prefers
 * the middle. Pure functions over plain arrays, so the screens stay thin and the rules are tested.
 */
export type Player = "x" | "o";
export type Cell = Player | null;
export type Difficulty = "easy" | "smart";

const other = (p: Player): Player => (p === "x" ? "o" : "x");
const pickAny = <T>(xs: T[], rand: () => number) => xs[Math.floor(rand() * xs.length)];

// ---------- tic-tac-toe: size x size cells, row by row; `k` marks in a line win (3 on 3x3, 4 on 5x5) ----------

const lineCache = new Map<string, number[][]>();

/** Every run of `k` cells in a row, a column or a diagonal of a size x size board. */
export function xoLines(size: number, k: number): number[][] {
  const id = `${size}:${k}`;
  const hit = lineCache.get(id);
  if (hit) return hit;
  const lines: number[][] = [];
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++)
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
        [1, 1],
        [1, -1],
      ]) {
        const end = [r + dr * (k - 1), c + dc * (k - 1)];
        if (end[0] < size && end[1] >= 0 && end[1] < size)
          lines.push(Array.from({ length: k }, (_, i) => (r + dr * i) * size + c + dc * i));
      }
  lineCache.set(id, lines);
  return lines;
}

const sizeOf = (b: Cell[]) => Math.round(Math.sqrt(b.length));

/** The winner and the winning line, "draw" on a full board, or null while the game goes on. */
export function xoResult(b: Cell[], k = 3): { winner: Player; line: number[] } | "draw" | null {
  for (const line of xoLines(sizeOf(b), k)) {
    const p = b[line[0]];
    if (p && line.every((i) => b[i] === p)) return { winner: p, line };
  }
  return b.every(Boolean) ? "draw" : null;
}

const free = (b: Cell[]) => b.flatMap((c, i) => (c ? [] : [i]));

/**
 * "smart": win if it can, else block the other side's win, else take the cell that helps most: each line through it
 * still open to a side counts, more the more of that side's marks it already holds (so the middle comes first on an
 * empty board, and a line the other side is building gets blocked early).
 */
export function xoMove(b: Cell[], me: Player, level: Difficulty, rand = Math.random, k = 3): number {
  const open = free(b);
  if (level === "easy") return pickAny(open, rand);
  const winsWith = (p: Player) =>
    open.find((i) => {
      const r = xoResult(
        b.map((c, n) => (n === i ? p : c)),
        k,
      );
      return r !== null && r !== "draw" && r.winner === p;
    });
  const win = winsWith(me) ?? winsWith(other(me));
  if (win !== undefined) return win;
  const lines = xoLines(sizeOf(b), k);
  const worth = (i: number) =>
    lines
      .filter((l) => l.includes(i))
      .reduce((sum, l) => {
        const mine = l.filter((n) => b[n] === me).length;
        const theirs = l.filter((n) => b[n] === other(me)).length;
        return sum + (theirs ? 0 : 4 ** mine) + (mine ? 0 : 3 ** theirs);
      }, 0);
  const scores = open.map(worth);
  const best = Math.max(...scores);
  return pickAny(
    open.filter((_, n) => scores[n] === best),
    rand,
  );
}

// ---------- Connect 4: cols x rows, cell index = row * cols + col, row 0 at the top ----------

export type Grid = { rows: number; cols: number; cells: Cell[] };

export const emptyGrid = (rows: number, cols: number): Grid => ({ rows, cols, cells: Array(rows * cols).fill(null) });

/** The row a disc dropped in `col` lands on, or -1 when the column is full. */
export function landing(g: Grid, col: number) {
  for (let row = g.rows - 1; row >= 0; row--) if (!g.cells[row * g.cols + col]) return row;
  return -1;
}

export function drop(g: Grid, col: number, p: Player): Grid {
  const row = landing(g, col);
  if (row < 0) return g;
  const cells = g.cells.slice();
  cells[row * g.cols + col] = p;
  return { ...g, cells };
}

export function c4Result(g: Grid): { winner: Player; line: number[] } | "draw" | null {
  const at = (r: number, c: number) => (r >= 0 && r < g.rows && c >= 0 && c < g.cols ? g.cells[r * g.cols + c] : null);
  for (let r = 0; r < g.rows; r++)
    for (let c = 0; c < g.cols; c++) {
      const p = at(r, c);
      if (!p) continue;
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
        [1, 1],
        [1, -1],
      ]) {
        const line = [0, 1, 2, 3].map((k) => [r + dr * k, c + dc * k] as const);
        if (line.every(([y, x]) => at(y, x) === p)) return { winner: p, line: line.map(([y, x]) => y * g.cols + x) };
      }
    }
  return g.cells.every(Boolean) ? "draw" : null;
}

const openCols = (g: Grid) => Array.from({ length: g.cols }, (_, c) => c).filter((c) => landing(g, c) >= 0);
const winsAt = (g: Grid, c: number, p: Player) => {
  const r = c4Result(drop(g, c, p));
  return r !== null && r !== "draw" && r.winner === p;
};

export function c4Move(g: Grid, me: Player, level: Difficulty, rand = Math.random): number {
  const cols = openCols(g);
  if (level === "easy") return pickAny(cols, rand);
  const win = cols.find((c) => winsAt(g, c, me)) ?? cols.find((c) => winsAt(g, c, other(me)));
  if (win !== undefined) return win;
  // Avoid a move that lets the other side win on the disc above it.
  const safe = cols.filter((c) => !openCols(drop(g, c, me)).some((k) => winsAt(drop(g, c, me), k, other(me))));
  const choices = safe.length ? safe : cols;
  const mid = (g.cols - 1) / 2;
  const best = Math.min(...choices.map((c) => Math.abs(c - mid)));
  return pickAny(
    choices.filter((c) => Math.abs(c - mid) === best),
    rand,
  );
}
