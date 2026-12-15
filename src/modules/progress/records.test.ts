import { describe, expect, it } from "vitest";

import { loadSeed } from "@/db/seed/files";
import { scoringRules } from "@/modules/scoring/profile";

import { finishLesson, localProfile, mergeRemote, newProfile } from "./local";
import {
  appendLog,
  cheerKey,
  LOG_CAP,
  type LogEntry,
  mergeLogs,
  personalBests,
  sessionCompare,
  stretch,
} from "./records";

const day = (d: number, h = 10) => new Date(Date.UTC(2026, 11, d, h)).toISOString();
const e = (d: number, points: number, right: number, wrong: number, page = 5, h = 10): LogEntry => ({
  at: day(d, h),
  page,
  points,
  right,
  wrong,
});

describe("session log", () => {
  it("keeps entries in time order and caps them", () => {
    let log: LogEntry[] = [];
    for (let i = 0; i < LOG_CAP + 5; i++)
      log = appendLog(log, { ...e(1, i, 1, 0), at: new Date(i * 1000).toISOString() });
    expect(log).toHaveLength(LOG_CAP);
    expect(log[0].points).toBe(5);
  });

  it("merges the device's and the account's logs without doubling one session", () => {
    const a = [e(1, 10, 5, 1)];
    const b = [{ ...e(1, 10, 5, 1), at: new Date(Date.parse(day(1)) + 30_000).toISOString() }, e(2, 4, 2, 2)];
    expect(mergeLogs(a, b)).toHaveLength(2);
  });

  it("finds the best day and the best session", () => {
    const log = [e(1, 10, 5, 1), e(1, 15, 6, 0, 6, 12), e(2, 20, 8, 2)];
    const { bestDay, bestSession } = personalBests(log, "points");
    expect(bestDay?.totals.points).toBe(25);
    expect(bestSession?.points).toBe(20);
    expect(personalBests(log, "right").bestSession?.right).toBe(8);
  });

  it("compares this week with the week before", () => {
    const now = new Date(day(15, 12));
    const log = [e(3, 50, 10, 4), e(12, 40, 9, 1), e(14, 60, 12, 0)];
    const w = stretch(log, 7, now);
    expect(w.now.points).toBe(100);
    expect(w.before.points).toBe(50);
    expect(w.now.sessions).toBe(2);
  });

  it("says the brightest true thing about a session", () => {
    const first = [e(1, 10, 5, 1)];
    expect(cheerKey(first[0], sessionCompare(first, first[0], "points"), "points").key).toBe("summary.first");
    const best = [e(1, 10, 5, 1), e(2, 30, 9, 1)];
    expect(cheerKey(best[1], sessionCompare(best, best[1], "points"), "points").key).toBe("summary.bestPoints");
    const more = [e(1, 40, 5, 1), e(2, 10, 5, 3), e(3, 20, 5, 3)];
    expect(cheerKey(more[2], sessionCompare(more, more[2], "points"), "points")).toEqual({
      key: "summary.morePoints",
      n: 10,
    });
    const fewer = [e(1, 40, 5, 1), e(2, 10, 5, 3), e(3, 10, 3, 1)];
    const c = cheerKey(fewer[2], sessionCompare(fewer, fewer[2], "points"), "points");
    expect(c.key).toBe("summary.moreAccurate");
  });
});

describe("profile log", () => {
  const rules = scoringRules.parse(loadSeed().scoringProfile.rules);

  it("is filled by a finished lesson and kept by a sync", () => {
    const p = newProfile("p1", "Adam", { kind: "letter", value: "A" }, "color.blue");
    expect(localProfile.parse(JSON.parse(JSON.stringify({ ...p, log: undefined }))).log).toEqual([]);
    const reads = [
      { itemId: "i1", cardTypeKey: "normal", segments: [], result: "correct" as const, gradedBy: "self" as const },
      { itemId: "i2", cardTypeKey: "normal", segments: [], result: "wrong" as const, gradedBy: "self" as const },
    ];
    const done = finishLesson(p, rules, 7, reads, new Date(day(4)));
    expect(done.profile.log).toHaveLength(1);
    expect(done.profile.log[0]).toMatchObject({ page: 7, right: 1, wrong: 1 });
    const merged = mergeRemote(done.profile, { ...p, log: [e(2, 5, 1, 0)] });
    expect(merged.log).toHaveLength(2);
  });
});
