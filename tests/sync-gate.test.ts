import { describe, expect, it, vi } from "vitest";

import { createSentLog, fingerprint, sameAsAccount, sharedFor } from "@/components/app/sync-gate";

describe("the progress sync's guards", () => {
  it("tells texts apart by a short fingerprint", () => {
    expect(fingerprint("abc")).toBe(fingerprint("abc"));
    expect(fingerprint("abc")).not.toBe(fingerprint("abd"));
    expect(fingerprint("x".repeat(100_000)).length).toBeLessThan(20);
  });

  it("answers a profile sent again unchanged without sending it, and sends any real change", () => {
    const log = createSentLog();
    const p = { id: "r1", records: { "41": { stars: 2 } }, effort: { "2026-12-26": { seconds: 60 } } };
    expect(log.answered("r1", "/api/v1/me/readers", p)).toBeNull();
    log.remember("r1", "/api/v1/me/readers", p, "student-1");
    expect(log.answered("r1", "/api/v1/me/readers", p)).toBe("student-1");
    // Only the sync bookkeeping is left out of the comparison.
    expect(log.answered("r1", "/api/v1/me/readers", { ...p, link: { at: "later" } })).toBe("student-1");
    expect(log.answered("r1", "/api/v1/me/readers", { ...p, effort: { "2026-12-26": { seconds: 61 } } })).toBeNull();
    // Another address, or another reader, is not the same upload.
    expect(log.answered("r1", "/api/v1/me/progress", p)).toBeNull();
    expect(log.answered("r2", "/api/v1/me/readers", p)).toBeNull();
  });

  it("shares one answer for a while, asks again after it, and never keeps a failure", async () => {
    let now = 0;
    let fail = false;
    const load = vi.fn(async () => (fail ? null : ["reader"]));
    const readers = sharedFor(load, 1000, () => now);
    await Promise.all([readers(), readers(), readers()]);
    expect(load).toHaveBeenCalledTimes(1);
    now = 999;
    await readers();
    expect(load).toHaveBeenCalledTimes(1);
    await readers(true);
    expect(load).toHaveBeenCalledTimes(2);
    now = 5000;
    fail = true;
    expect(await readers()).toBeNull();
    fail = false;
    expect(await readers()).toEqual(["reader"]);
    expect(load).toHaveBeenCalledTimes(4);
  });
});

describe("a reader the account already holds", () => {
  const key = (p: { records: unknown; effort: Record<string, number> }) =>
    JSON.stringify([p.records, Object.entries(p.effort).map(([d, s]) => [d, Math.floor(s / 60)])]);
  const account = {
    id: "dev-1",
    name: "Omar",
    records: { "41": { stars: 2 } },
    effort: { "2026-12-26": 125 },
    drafts: { "41": { at: "x", deck: [] } },
    gameBest: { "treasure:5": 9 },
    album: { a: { page: 41, at: "2026-12-20" }, b: { page: 42, at: "2026-12-21" } },
  };

  it("is not sent when nothing differs, whatever the order of its keys", () => {
    const merged = { ...account, album: { b: account.album.b, a: account.album.a }, effort: { "2026-12-26": 170 } };
    expect(sameAsAccount(merged, account, key)).toBe(true);
  });

  it("is sent for any real difference", () => {
    expect(sameAsAccount({ ...account, id: "other" }, account, key)).toBe(false);
    expect(sameAsAccount({ ...account, name: "Omar Ali" }, account, key)).toBe(false);
    expect(sameAsAccount({ ...account, records: { "41": { stars: 3 } } }, account, key)).toBe(false);
    expect(sameAsAccount({ ...account, effort: { "2026-12-26": 185 } }, account, key)).toBe(false);
    expect(sameAsAccount({ ...account, drafts: { "41": { at: "y", deck: [] } } }, account, key)).toBe(false);
    expect(sameAsAccount({ ...account, gameBest: { "treasure:5": 10 } }, account, key)).toBe(false);
    expect(sameAsAccount({ ...account, album: { ...account.album, a: { page: 41, at: "2026-12-19" } } }, account, key)).toBe(false);
  });
});
