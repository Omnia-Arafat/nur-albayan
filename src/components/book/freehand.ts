import { getStroke } from "perfect-freehand";

/**
 * A hand-drawn line as a filled outline (perfect-freehand): smoothed, thinner where the hand moves fast and
 * fuller where it slows, like ink from a real pen. `pts` is a flat list x0, y0, x1, y1... in canvas pixels;
 * `even` keeps one width all along (a highlighter or an eraser); `done` rounds off the end of a finished line.
 */
export function freehand(pts: number[], size: number, { even = false, done = true } = {}): Path2D {
  const points: [number, number][] = [];
  for (let i = 0; i + 1 < pts.length; i += 2) points.push([pts[i], pts[i + 1]]);
  const outline = getStroke(points, {
    size,
    thinning: even ? 0 : 0.5,
    smoothing: 0.5,
    streamline: 0.5,
    simulatePressure: !even,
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
