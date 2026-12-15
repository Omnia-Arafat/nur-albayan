import { getStroke } from "perfect-freehand";

/**
 * A hand-drawn line as a filled outline (perfect-freehand): smoothed, thinner where the hand moves fast and
 * fuller where it slows, like ink from a real pen. `pts` is a flat list x0, y0, x1, y1... in canvas pixels;
 * `even` keeps one width all along (a highlighter or an eraser); `done` rounds off the end of a finished line.
 * `pressure` (0..1, one per point) is a stylus's real pressure; without it, pressure is guessed from the speed.
 */
export function freehand(
  pts: number[],
  size: number,
  { even = false, done = true, pressure }: { even?: boolean; done?: boolean; pressure?: number[] } = {},
): Path2D {
  const real = !even && pressure !== undefined && pressure.length * 2 >= pts.length - 1;
  const points: number[][] = [];
  for (let i = 0; i + 1 < pts.length; i += 2)
    points.push(real ? [pts[i], pts[i + 1], pressure[i / 2] ?? 0.5] : [pts[i], pts[i + 1]]);
  const outline = getStroke(points, {
    size,
    thinning: even ? 0 : 0.5,
    smoothing: 0.5,
    streamline: 0.5,
    simulatePressure: !even && !real,
    last: done,
  });
  const path = new Path2D();
  if (!outline.length) return path;
  // A closed curve through the midpoints of the outline, so its corners stay round.
  const [x0, y0] = outline[0];
  path.moveTo(x0, y0);
  for (let i = 0; i < outline.length; i++) {
    const [ax, ay] = outline[i];
    const [bx, by] = outline[(i + 1) % outline.length];
    path.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
  }
  path.closePath();
  return path;
}

/**
 * Sizes a drawing canvas to `w`×`h` CSS pixels at the screen's density and clears it, ready to draw in CSS pixels.
 * Returns null when the browser gives no 2D context.
 */
export function freshCanvas(c: HTMLCanvasElement, w: number, h: number) {
  const dpr = window.devicePixelRatio || 1;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return ctx;
}
