import { describe, expect, it } from "vitest";

import { bestKey, draw, REWARDS, rewardFor } from "@/modules/games/rewards";

describe("treasure and fishing rewards", () => {
  it("gives the same reward every time when fixed", () => {
    for (const id of ["a", "b", "p005-r01-i2"]) {
      expect(rewardFor("treasure", "fixed", id, 1)).toEqual({ kind: "single", points: 10 });
      expect(rewardFor("fishing", "fixed", id, 3)).toEqual({ kind: "medium", points: 10 });
    }
  });

  it("draws a stable reward per word and round when random, and uses every kind", () => {
    expect(rewardFor("fishing", "random", "w1", 2)).toEqual(rewardFor("fishing", "random", "w1", 2));
    const ids = Array.from({ length: 200 }, (_, i) => `p005-r0${i % 9}-i${i}`);
    for (const game of ["treasure", "fishing"] as const) {
      const kinds = new Set(ids.map((id) => rewardFor(game, "random", id, 1).kind));
      expect(kinds.size).toBe(REWARDS[game].length);
    }
  });

  it("draws in [0, 1)", () => {
    for (let r = 0; r < 50; r++) {
      const x = draw(`id${r}`, r);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it("keeps a best score per game and page", () => {
    expect(bestKey("treasure", "5")).toBe("treasure:5");
  });
});
