import { describe, expect, it } from "vitest";

import { loadSeed } from "@/db/seed/files";

import { masteryStep, withMastery } from "./engine";

const rules = loadSeed().scoringProfile.rules;
const fresh = { missCount: 1, correctStreak: 0, mastered: false };

describe("withMastery", () => {
  it("masters a word after the class's count of right reads in a row", () => {
    const five = withMastery(rules, 5);
    let e = fresh;
    for (let i = 0; i < 4; i++) e = masteryStep(five, e, "correct");
    expect(e.mastered).toBe(false);
    expect(masteryStep(five, e, "correct").mastered).toBe(true);
    expect(masteryStep(withMastery(rules, 1), fresh, "correct").mastered).toBe(true);
  });
  it("keeps the rules for a missing or out-of-range count", () => {
    expect(withMastery(rules, 0)).toBe(rules);
    expect(withMastery(rules, 11)).toBe(rules);
    expect(withMastery(rules, 2.5)).toBe(rules);
  });
});
