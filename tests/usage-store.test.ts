import { describe, expect, it } from "vitest";

import { createUsageStore, STALE_MS } from "@/components/app/usage-store";

/** A plain in-memory stand-in for localStorage. */
function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
  };
}

describe("use counts kept on the device until sent", () => {
  it("brings back the counts of a tab that was killed, once, and never those of a living tab", () => {
    const storage = memoryStorage();
    let now = 0;
    const clock = () => now;
    const killed = createUsageStore(storage, "a", clock);
    const living = createUsageStore(storage, "b", clock);
    killed.write({ seconds: 120, uses: { timer: 2 } });
    living.write({ seconds: 30, uses: { timer: 1, laser: 1 } });

    const next = createUsageStore(storage, "c", clock);
    now = STALE_MS - 1;
    expect(next.claim()).toEqual({ seconds: 0, uses: {} });

    now = STALE_MS + 1;
    living.write({ seconds: 35, uses: { timer: 1, laser: 1 } }); // still alive: its entry is fresh again
    expect(next.claim()).toEqual({ seconds: 120, uses: { timer: 2 } });
    expect(createUsageStore(storage, "d", clock).claim()).toEqual({ seconds: 0, uses: {} });
    expect(living.taken()).toBeNull();
  });

  it("tells a tab that wakes up which of its counts were taken, so they are not sent twice", () => {
    const storage = memoryStorage();
    let now = 0;
    const frozen = createUsageStore(storage, "a", () => now);
    frozen.write({ seconds: 60, uses: { pen: 3 } });
    now = STALE_MS * 2;
    expect(createUsageStore(storage, "b", () => now).claim()).toEqual({ seconds: 60, uses: { pen: 3 } });
    expect(frozen.taken()).toEqual({ seconds: 60, uses: { pen: 3 } });
    expect(frozen.taken()).toBeNull();
  });

  it("leaves nothing behind once everything is sent, and skips an entry it cannot read", () => {
    const storage = memoryStorage();
    const tab = createUsageStore(storage, "a", () => 0);
    tab.write({ seconds: 10, uses: {} });
    tab.write({ seconds: 0, uses: {} });
    expect(storage.length).toBe(0);
    storage.setItem("nur-albayan.usage.broken", "{not json");
    expect(createUsageStore(storage, "b", () => STALE_MS).claim()).toEqual({ seconds: 0, uses: {} });
    expect(storage.length).toBe(0);
  });
});
