import { describe, expect, it } from "vitest";

import { loadSeed } from "@/db/seed/files";
import { scoringRules } from "@/modules/scoring/profile";

import {
  addEffort,
  dayKey,
  effortTotals,
  gameRead,
  mergeRemote,
  earnedBadges,
  finishLesson,
  levelOf,
  masteredCount,
  newProfile,
  openMistakes,
  removeMistake,
  restoreMistake,
  reviewMistake,
  streakOf,
  xpOf,
} from "./local";

const seed = loadSeed();
const rules = scoringRules.parse(seed.scoringProfile.rules);
const word = (id: string, result: "correct" | "wrong") => ({
  itemId: id,
  cardTypeKey: "normal",
  segments: [{ text: "x", role: "target" }],
  result,
  gradedBy: "teacher" as const,
});

describe("device progress", () => {
  const day = new Date(2026, 9, 11);
  const fresh = newProfile("p1", "R", { kind: "letter", value: "x" }, "color.blue", day);

  it("records a finished lesson and banks the missed words", () => {
    const reads = [word("a", "correct"), word("b", "wrong"), word("c", "correct"), word("b", "correct")];
    const { profile, summary, missed } = finishLesson(fresh, rules, 41, reads, day);
    expect(summary.correct).toBe(3);
    expect(profile.records["41"].completedCount).toBe(1);
    expect(Object.keys(profile.mistakes)).toEqual(["b"]);
    expect(profile.mistakes.b.correctStreak).toBe(1);
    expect(missed.map((m) => m.itemId)).toEqual(["b"]);
    expect(profile.days).toEqual([dayKey(day)]);
  });

  it("masters a banked word after the configured streak", () => {
    let p = finishLesson(fresh, rules, 41, [word("b", "wrong")], day).profile;
    for (let i = 0; i < rules.mastery.consecutiveCorrect; i++) p = reviewMistake(p, rules, "b", "correct", day);
    expect(p.mistakes.b.mastered).toBe(true);
  });

  it("takes a word out by hand without counting it as mastered, and can put it back", () => {
    const p = finishLesson(fresh, rules, 41, [word("b", "wrong")], day).profile;
    const gone = removeMistake(p, "b", day);
    expect(openMistakes(gone)).toEqual([]);
    expect(masteredCount(gone)).toBe(0);
    const back = restoreMistake(gone, p.mistakes.b);
    expect(openMistakes(back).map((m) => m.itemId)).toEqual(["b"]);
  });

  it("counts a streak through yesterday and finds the level by points", () => {
    const p = { ...fresh, days: ["2026-10-09", "2026-10-10"] };
    expect(streakOf(p, day)).toBe(2);
    const levels = seed.levels.map((l) => ({ ...l, name: l.key }));
    expect(levelOf(levels, 0).current.position).toBe(1);
    expect(levelOf(levels, 10_000).next).toBeNull();
    expect(xpOf(fresh, rules, { perLesson: 20, perStar: 5 })).toBe(0);
    const done = finishLesson(fresh, rules, 41, [word("a", "correct")], day).profile;
    expect(xpOf(done, rules, { perLesson: 20, perStar: 5 })).toBe(20 + 3 * 5 + 2);
    // Game points (word wall, ladder) count toward the level too.
    expect(xpOf({ ...done, gamePoints: 7 }, rules, { perLesson: 20, perStar: 5 })).toBe(20 + 3 * 5 + 2 + 7);
  });

  it("awards badges from their data rules", () => {
    const p = finishLesson(fresh, rules, 41, [word("a", "correct")], day).profile;
    expect(earnedBadges(p, seed.badges, day)).toContain("first-lesson");
    expect(earnedBadges(fresh, seed.badges, day)).toEqual([]);
  });

  it("counts a page read in short sessions only once all its cards are covered", () => {
    const first = finishLesson(fresh, rules, 41, [word("a", "correct"), word("b", "wrong")], day, {
      cards: 2,
      total: 3,
    });
    expect(first.pass).toEqual({ covered: 2, total: 3 });
    expect(first.profile.records["41"]).toBeUndefined();
    expect(first.profile.pagesByDay[dayKey(day)]).toBeUndefined();
    expect(earnedBadges(first.profile, seed.badges, day)).not.toContain("first-lesson");
    // The words and the reading day count straight away.
    expect(Object.keys(first.profile.mistakes)).toEqual(["b"]);
    expect(first.profile.days).toEqual([dayKey(day)]);

    const last = finishLesson(first.profile, rules, 41, [word("c", "correct")], day, { cards: 1, total: 3 });
    expect(last.pass).toBeUndefined();
    expect(last.profile.passes["41"]).toBeUndefined();
    expect(last.profile.records["41"].completedCount).toBe(1);
    // The stars come from every card of the page: 2 right of 3.
    expect(last.profile.records["41"].stars).toBe(
      finishLesson(fresh, rules, 41, [word("a", "correct"), word("b", "wrong"), word("c", "correct")], day).summary
        .stars,
    );
    expect(last.profile.pagesByDay[dayKey(day)]).toBe(1);
    expect(earnedBadges(last.profile, seed.badges, day)).toContain("first-lesson");
  });

  it("logs effort and fills the words album with words read right", () => {
    const reads = [word("a", "correct"), word("b", "wrong"), word("c", "correct")];
    const { profile } = finishLesson(fresh, rules, 41, reads, day);
    expect(profile.effort[dayKey(day)]).toEqual({ seconds: 0, words: 3 });
    expect(Object.keys(profile.album).sort()).toEqual(["a", "c"]);
    expect(profile.album.a).toEqual({ page: 41, at: dayKey(day) });

    // A banked word read right later joins the album; a game read counts as a word read.
    const later = new Date(2026, 9, 12);
    const reviewed = reviewMistake(profile, rules, "b", "correct", later);
    expect(reviewed.album.b).toEqual({ page: 41, at: dayKey(later) });
    const played = gameRead(
      addEffort(reviewed, { seconds: 90 }, later),
      rules,
      { itemId: "d", bookPage: 42, segments: [], result: "correct" },
      5,
      later,
    );
    expect(played.effort[dayKey(later)]).toEqual({ seconds: 90, words: 2 });
    expect(played.album.d.page).toBe(42);
    expect(effortTotals(played)).toEqual({ seconds: 90, words: 5, days: 2 });
  });

  it("merges effort and album from the account without counting twice", () => {
    const k = dayKey(day);
    const local = {
      ...fresh,
      effort: { [k]: { seconds: 300, words: 10 } },
      album: { a: { page: 41, at: "2026-10-12" } },
    };
    const remote = {
      ...fresh,
      effort: { [k]: { seconds: 120, words: 14 }, "2026-10-01": { seconds: 60, words: 2 } },
      album: { a: { page: 41, at: "2026-10-10" }, z: { page: 50, at: "2026-10-05" } },
    };
    const m = mergeRemote(local, remote);
    expect(m.effort[k]).toEqual({ seconds: 300, words: 14 });
    expect(m.effort["2026-10-01"]).toEqual({ seconds: 60, words: 2 });
    expect(m.album).toEqual({ a: { page: 41, at: "2026-10-10" }, z: { page: 50, at: "2026-10-05" } });
  });
});
