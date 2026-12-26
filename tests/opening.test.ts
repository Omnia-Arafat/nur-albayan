import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const reply = (body: unknown, ok = true) => Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response);

describe("the page's opening request", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("is one request for every part asked as the page opens", async () => {
    const fetch = vi.fn(() => reply({ me: { viewer: null }, timer: { enabled: true }, teachTools: { enabled: false } }));
    vi.stubGlobal("fetch", fetch);
    const { opening } = await import("@/components/app/opening");
    const [me, timer, tools] = await Promise.all([
      opening("me", "/api/v1/me"),
      opening("timer", "/api/v1/me/timer"),
      opening("teachTools", "/api/v1/me/teach-tools"),
    ]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]).toEqual(["/api/v1/me/boot", { cache: "no-store" }]);
    expect([me, timer, tools]).toEqual([{ viewer: null }, { enabled: true }, { enabled: false }]);
  });

  it("asks a part's own address when the opening request failed", async () => {
    const fetch = vi.fn((url: string) => (url.endsWith("/boot") ? reply(null, false) : reply({ settings: { a: 1 } })));
    vi.stubGlobal("fetch", fetch);
    const { opening } = await import("@/components/app/opening");
    expect(await opening("classSettings", "/api/v1/me/class-settings")).toEqual({ settings: { a: 1 } });
    expect(fetch.mock.calls.map((c) => c[0])).toEqual(["/api/v1/me/boot", "/api/v1/me/class-settings"]);
  });

  it("asks a part's own address once the opening request is old", async () => {
    const fetch = vi.fn((url: string) => reply(url.endsWith("/boot") ? { me: { viewer: null } } : { enabled: true }));
    vi.stubGlobal("fetch", fetch);
    const { opening } = await import("@/components/app/opening");
    await opening("me", "/api/v1/me");
    vi.advanceTimersByTime(6000);
    expect(await opening("timer", "/api/v1/me/timer")).toEqual({ enabled: true });
    expect(fetch.mock.calls.map((c) => c[0])).toEqual(["/api/v1/me/boot", "/api/v1/me/timer"]);
  });

  it("asks an address once for every part that wants it after the opening request is old", async () => {
    const fetch = vi.fn((url: string) => reply(url.endsWith("/boot") ? { me: { viewer: null } } : { viewer: { a: 1 } }));
    vi.stubGlobal("fetch", fetch);
    const { opening } = await import("@/components/app/opening");
    await opening("me", "/api/v1/me");
    vi.advanceTimersByTime(6000);
    const answers = await Promise.all([1, 2, 3, 4].map(() => opening("me", "/api/v1/me")));
    expect(answers).toEqual(Array(4).fill({ viewer: { a: 1 } }));
    expect(fetch.mock.calls.map((c) => c[0])).toEqual(["/api/v1/me/boot", "/api/v1/me"]);
  });

  it("shares a fresh ask among the parts asking with it, and with opening calls right after", async () => {
    const fetch = vi.fn((url: string) => reply(url.endsWith("/boot") ? { me: { viewer: null } } : { viewer: { a: 1 } }));
    vi.stubGlobal("fetch", fetch);
    const { again, opening } = await import("@/components/app/opening");
    await opening("me", "/api/v1/me");
    vi.advanceTimersByTime(6000);
    await Promise.all([again("/api/v1/me"), again("/api/v1/me")]);
    expect(await opening("me", "/api/v1/me")).toEqual({ viewer: { a: 1 } });
    expect(fetch).toHaveBeenCalledTimes(2);
    // Once that fresh ask has answered, the next one goes out again.
    await again("/api/v1/me");
    expect(fetch.mock.calls.map((c) => c[0])).toEqual(["/api/v1/me/boot", "/api/v1/me", "/api/v1/me"]);
  });

  it("gives null when nothing answers", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
    const { opening } = await import("@/components/app/opening");
    expect(await opening("me", "/api/v1/me")).toBeNull();
  });
});
