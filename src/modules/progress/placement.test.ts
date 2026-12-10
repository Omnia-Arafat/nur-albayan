import { describe, expect, it } from "vitest";

import { placementStart, spread } from "./placement";

const pages = Array.from({ length: 90 }, (_, i) => i + 3);
const reads = (pattern: string) => [...pattern].map((c, i) => ({ page: 3 + i * 3, right: c === "1" }));

describe("placement test", () => {
  it("starts after the last right card before the reading goes wrong for good", () => {
    // pages 3, 6, 9, 12, 15 …: right up to 12, then misses from 15.
    expect(placementStart(reads("1111001000"), pages)).toBe(13);
  });
  it("does not count a single slip", () => {
    expect(placementStart(reads("1101111100"), pages)).toBe(25);
  });
  it("starts at the beginning when the first cards are missed", () => {
    expect(placementStart(reads("0011111111"), pages)).toBe(3);
  });
  it("starts at the last card's page when all is read right", () => {
    expect(placementStart(reads("1111111111"), pages)).toBe(30);
  });
  it("spreads the cards evenly over the pages, first and last included", () => {
    const all = Array.from({ length: 90 }, (_, i) => ({ page: i + 1, items: [i + 1] }));
    const got = spread(all, 30, (x) => x[0]);
    expect(got).toHaveLength(30);
    expect(got[0]).toBe(1);
    expect(got[29]).toBe(90);
    expect([...got].sort((a, b) => a - b)).toEqual(got);
  });
});
