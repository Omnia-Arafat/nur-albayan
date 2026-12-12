/**
 * Arrow keys on a square grid of `n` by `n` cells, numbered row by row: up and down move a row, left and right move
 * along the row in the reading direction (so in Arabic, right goes back). Gives null for a key that is not an arrow,
 * the same cell at an edge, else the cell to move to.
 */
export function gridStep(key: string, i: number, n: number, rtl: boolean): number | null {
  const step: Record<string, number> = {
    ArrowUp: -n,
    ArrowDown: n,
    ArrowRight: rtl ? -1 : 1,
    ArrowLeft: rtl ? 1 : -1,
  };
  const d = step[key];
  if (d === undefined) return null;
  const j = i + d;
  const sameRow = key === "ArrowLeft" || key === "ArrowRight";
  if (j < 0 || j >= n * n || (sameRow && Math.floor(j / n) !== Math.floor(i / n))) return i;
  return j;
}
