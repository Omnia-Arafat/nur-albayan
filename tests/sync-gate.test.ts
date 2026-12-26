import { describe, expect, it, vi } from "vitest";

import { createSentLog, fingerprint, sharedFor } from "@/components/app/sync-gate";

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
