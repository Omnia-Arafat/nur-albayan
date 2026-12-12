import { describe, expect, it } from "vitest";

import { createLimiter, kindOf } from "@/lib/rate-limit";

const limits = { page: 3, api: 3, words: 1 };

describe("rate limiter", () => {
  it("allows up to the limit in a window, then refuses with the seconds left", () => {
    const l = createLimiter(limits, 60_000);
    for (let i = 0; i < 3; i++) expect(l.hit("1.1.1.1", "page", 1000).ok).toBe(true);
    expect(l.hit("1.1.1.1", "page", 21_000)).toEqual({ ok: false, retryAfter: 40 });
  });
  it("starts a fresh window after a minute", () => {
    const l = createLimiter(limits, 60_000);
    for (let i = 0; i < 4; i++) l.hit("1.1.1.1", "page", 0);
    expect(l.hit("1.1.1.1", "page", 60_000).ok).toBe(true);
  });
  it("counts clients and kinds apart", () => {
    const l = createLimiter(limits, 60_000);
    expect(l.hit("a", "words", 0).ok).toBe(true);
    expect(l.hit("a", "words", 0).ok).toBe(false);
    expect(l.hit("b", "words", 0).ok).toBe(true);
    expect(l.hit("a", "page", 0).ok).toBe(true);
  });
  it("sorts paths into page, API and words", () => {
    expect(kindOf("/ar/cards/3")).toBe("page");
    expect(kindOf("/api/v1/lessons/3")).toBe("api");
    expect(kindOf("/api/v1/words")).toBe("words");
  });
});

describe("session paths", () => {
  it("match the old proxy's list", async () => {
    const src = (await import("node:fs")).readFileSync("src/proxy.ts", "utf8");
    const re = new RegExp(src.match(/const SESSION = \/(.+)\/;/)![1]);
    for (const p of [
      "/ar/teacher",
      "/ar/teacher/homework",
      "/en/admin/issues",
      "/ar/profile",
      "/ar/sign-in",
      "/api/v1/me",
    ])
      expect(re.test(p), p).toBe(true);
    for (const p of ["/ar/cards/3", "/ar", "/ar/teachers", "/ar/profile/x", "/ar/games"])
      expect(re.test(p), p).toBe(false);
  });
});
