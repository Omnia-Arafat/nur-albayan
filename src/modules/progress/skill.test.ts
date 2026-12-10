import { describe, expect, it } from "vitest";

import type { LocalProfile } from "./local";
import { skillLevelOf, unitsOf } from "./skill";

const lessons = [
  { bookPage: 1, drillable: 0, stagePosition: 0, stageTitle: "intro" },
  { bookPage: 2, drillable: 5, stagePosition: 1, stageTitle: "alphabet" },
  { bookPage: 3, drillable: 5, stagePosition: 2, stageTitle: "unit 1" },
  { bookPage: 4, drillable: 5, stagePosition: 2, stageTitle: "unit 1" },
  { bookPage: 5, drillable: 5, stagePosition: 3, stageTitle: "unit 2" },
];
const me = (read: number[]) =>
  ({
    records: Object.fromEntries(read.map((p) => [String(p), { completedCount: 1, stars: 2 }])),
  }) as unknown as LocalProfile;

describe("skill levels", () => {
  it("starts on the first level, the next one being the alphabet", () => {
    const { current, next, left, levels } = skillLevelOf(unitsOf(lessons, me([])));
    expect(levels.map((l) => l.key)).toEqual(["level.skill.0", "level.skill.1", "level.skill.2", "level.skill.3"]);
    expect(current.position).toBe(1);
    expect(next?.key).toBe("level.skill.1");
    expect(left).toBe(1);
  });
  it("a unit counts once every page with cards is read", () => {
    expect(skillLevelOf(unitsOf(lessons, me([2, 3]))).current.key).toBe("level.skill.1");
    const r = skillLevelOf(unitsOf(lessons, me([2, 3, 4])));
    expect(r.current.key).toBe("level.skill.2");
    expect(r.next?.key).toBe("level.skill.3");
  });
  it("is the furthest unit finished, even with earlier units skipped", () => {
    const r = skillLevelOf(unitsOf(lessons, me([5])));
    expect(r.current.key).toBe("level.skill.3");
    expect(r.next).toBeNull();
  });
});
