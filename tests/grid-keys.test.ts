import { describe, expect, it } from "vitest";

import { gridStep } from "@/modules/keyboard/grid";

describe("arrow keys on a grid", () => {
  it("moves by rows and, along a row, with the reading direction", () => {
    expect(gridStep("ArrowDown", 0, 4, false)).toBe(4);
    expect(gridStep("ArrowUp", 5, 4, false)).toBe(1);
    expect(gridStep("ArrowRight", 1, 4, false)).toBe(2);
    expect(gridStep("ArrowRight", 1, 4, true)).toBe(0);
    expect(gridStep("ArrowLeft", 1, 4, true)).toBe(2);
  });

  it("stays at the edges and ignores other keys", () => {
    expect(gridStep("ArrowUp", 2, 4, false)).toBe(2);
    expect(gridStep("ArrowDown", 13, 4, false)).toBe(13);
    expect(gridStep("ArrowRight", 3, 4, false)).toBe(3);
    expect(gridStep("ArrowLeft", 4, 4, false)).toBe(4);
    expect(gridStep("Enter", 4, 4, false)).toBeNull();
  });
});
