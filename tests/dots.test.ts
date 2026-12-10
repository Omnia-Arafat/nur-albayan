import { describe, expect, it } from "vitest";

import { allLines, boxCount, dotsMove, dotsResult, drawLine, emptyDots, sidesOf } from "@/modules/games/dots";

describe("Dots and Boxes", () => {
  it("counts the lines of a board", () => {
    // 2x2 boxes: 3 rows of 2 across, 2 rows of 3 down.
    expect(allLines(2, 2)).toHaveLength(12);
  });

  it("gives a box to whoever draws its fourth side, and only then", () => {
    let g = emptyDots(1, 2);
    const [a, b, c, d] = sidesOf(0, 0);
    for (const l of [a, b, c]) {
      const r = drawLine(g, l, "x");
      expect(r.closed).toBe(0);
      g = r.g;
    }
    const last = drawLine(g, d, "o");
    expect(last.closed).toBe(1);
    expect(boxCount(last.g, "o")).toBe(1);
    // A line already drawn changes nothing.
    expect(drawLine(last.g, d, "x").closed).toBe(0);
  });

  it("closes two boxes with one shared line", () => {
    let g = emptyDots(1, 2);
    for (const l of [...sidesOf(0, 0), ...sidesOf(0, 1)].filter((l) => l !== "v:0:1")) g = drawLine(g, l, "x").g;
    expect(drawLine(g, "v:0:1", "o").closed).toBe(2);
  });

  it("ends when every line is drawn", () => {
    let g = emptyDots(1, 1);
    expect(dotsResult(g)).toBeNull();
    for (const l of sidesOf(0, 0)) g = drawLine(g, l, "x").g;
    expect(dotsResult(g)).toEqual({ winner: "x" });
  });

  it("smart closes a box when it can, and otherwise gives none away", () => {
    let g = emptyDots(2, 2);
    for (const l of ["h:0:0", "h:1:0", "v:0:0"]) g = drawLine(g, l, "x").g;
    expect(dotsMove(g, "smart")).toBe("v:0:1");
    let h = emptyDots(2, 2);
    for (const l of ["h:0:0", "v:0:0"]) h = drawLine(h, l, "x").g;
    for (let i = 0; i < 20; i++) {
      const m = dotsMove(h, "smart");
      // Neither third side of box 0,0.
      expect(["h:1:0", "v:0:1"]).not.toContain(m);
    }
  });
});
