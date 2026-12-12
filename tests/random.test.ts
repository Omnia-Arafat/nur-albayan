import { describe, expect, it } from "vitest";

import { seededRandom, seededShuffle } from "@/lib/random";

describe("repeatable randomness", () => {
  it("gives the same series for the same seed, in [0, 1)", () => {
    const a = seededRandom(7);
    const b = seededRandom(7);
    for (let i = 0; i < 100; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it("shuffles to the same order for a seed, keeps every item and differs between seeds", () => {
    const xs = Array.from({ length: 20 }, (_, i) => i);
    expect(seededShuffle(xs, 3)).toEqual(seededShuffle(xs, 3));
    expect([...seededShuffle(xs, 3)].sort((p, q) => p - q)).toEqual(xs);
    expect(seededShuffle(xs, 3)).not.toEqual(seededShuffle(xs, 4));
    expect(xs).toEqual(Array.from({ length: 20 }, (_, i) => i));
  });
});
