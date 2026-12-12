import { describe, expect, it } from "vitest";

import { linkedTo, mergeRemote, newProfile, progressKey } from "./local";

const day = new Date(2026, 9, 13);
const base = newProfile("p1", "R", { kind: "letter", value: "x" }, "color.blue", day);
const rec = (best: number, stars: number, done = 1) => ({
  bestScore: best,
  latestScore: best,
  cumulativeScore: best,
  stars,
  completedCount: done,
});
const miss = (id: string, n: number, mastered = false, at = "2026-10-13T10:00:00.000Z") => ({
  itemId: id,
  bookPage: 41,
  segments: [{ text: "x", role: "target" }],
  missCount: n,
  correctStreak: 0,
  mastered,
  updatedAt: at,
});

describe("account sync", () => {
  it("keeps the better of each value and joins days, badges and words", () => {
    const local = { ...base, records: { "41": rec(10, 1) }, days: ["2026-10-12"], badges: ["a"], gamePoints: 5 };
    const remote = {
      ...base,
      records: { "41": rec(14, 3, 2), "42": rec(8, 2) },
      mistakes: { w: miss("w", 2) },
      days: ["2026-10-11"],
      badges: ["b"],
      gamePoints: 3,
    };
    const m = mergeRemote(local, remote);
    expect(m.records["41"]).toMatchObject({ bestScore: 14, stars: 3, completedCount: 2 });
    expect(m.records["42"].stars).toBe(2);
    expect(m.mistakes.w.missCount).toBe(2);
    expect(m.days).toEqual(["2026-10-11", "2026-10-12"]);
    expect(m.badges.sort()).toEqual(["a", "b"]);
    expect(m.gamePoints).toBe(5);
  });

  it("keeps the higher treasure and fishing best of each page from either side", () => {
    const local = { ...base, gameBest: { "treasure:5": 120, "fishing:5": 30 } };
    const remote = { ...base, gameBest: { "treasure:5": 90, "fishing:6": 45 } };
    expect(mergeRemote(local, remote).gameBest).toEqual({ "treasure:5": 120, "fishing:5": 30, "fishing:6": 45 });
  });

  it("drops a page or word the account held last time but no longer has", () => {
    const synced = linkedTo({ ...base, records: { "41": rec(10, 1) }, mistakes: { w: miss("w", 1) } }, "s1", day);
    const local = { ...synced, records: { ...synced.records, "43": rec(5, 1) } };
    const m = mergeRemote(local, { ...base });
    expect(Object.keys(m.records)).toEqual(["43"]);
    expect(m.mistakes).toEqual({});
  });

  it("carries a word a teacher marked learned", () => {
    const local = { ...base, mistakes: { w: miss("w", 2, false, "2026-10-13T09:00:00.000Z") } };
    const m = mergeRemote(local, { ...base, mistakes: { w: miss("w", 1, true) } });
    expect(m.mistakes.w).toMatchObject({ mastered: true, missCount: 2 });
  });

  it("ignores sync bookkeeping when deciding whether to save", () => {
    expect(progressKey(linkedTo(base, "s1", day))).toBe(progressKey(base));
  });
});

describe("account sync of the learner's choices", () => {
  const at = (h: number) => `2026-10-13T${String(h).padStart(2, "0")}:00:00.000Z`;
  const local = {
    ...base,
    name: "Here",
    avatar: { kind: "icon" as const, value: "star" },
    colorTokenKey: "color.red",
    settings: { "sound.enabled": false, "sound.volume": 30 },
    prefsAt: at(9),
  };
  const remote = {
    ...base,
    name: "Account",
    avatar: { kind: "letter" as const, value: "b" },
    colorTokenKey: "color.green",
    settings: { "sound.enabled": true, "display.themeMode": "dark" },
    prefsAt: at(11),
  };

  it("takes the newer side's settings, picture and colour, but keeps the device's volume", () => {
    const m = mergeRemote(local, remote);
    expect(m.avatar).toEqual({ kind: "letter", value: "b" });
    expect(m.colorTokenKey).toBe("color.green");
    expect(m.settings).toEqual({ "sound.enabled": true, "display.themeMode": "dark", "sound.volume": 30 });
    expect(m.prefsAt).toBe(at(11));
  });

  it("keeps this device's choices when they are newer", () => {
    const m = mergeRemote({ ...local, prefsAt: at(12) }, remote);
    expect(m.avatar.value).toBe("star");
    expect(m.settings["sound.enabled"]).toBe(false);
  });

  it("uses the account's name, the latest placement test and the higher ladder climb", () => {
    const placement = (h: number, start: number) => ({ at: at(h), start, right: 20, total: 30 });
    const m = mergeRemote(
      { ...local, placement: placement(8, 12), peaks: 3 },
      { ...remote, placement: placement(10, 30), peaks: 5 },
    );
    expect(m.name).toBe("Account");
    expect(m.placement?.start).toBe(30);
    expect(m.peaks).toBe(5);
  });
});
