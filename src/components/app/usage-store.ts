/**
 * Use counts not yet sent, kept on the device so a tab that is killed (a phone closing it in the background) loses
 * none. Each tab keeps its own entry, refreshed while it lives. A tab takes another's entry only once that one has been
 * silent for STALE_MS, and removes it as it takes it; if the silent tab wakes up after all, it finds its entry gone and
 * takes those counts off its own, so nothing is counted twice. The storage is passed in, so it can be tested.
 */
export type Counts = { seconds: number; uses: Record<string, number> };

const PREFIX = "nur-albayan.usage.";
/** Longer than a background tab's slowest timer, so a living tab is never taken from. */
export const STALE_MS = 10 * 60_000;

const empty = (c: Counts) => c.seconds <= 0 && Object.keys(c.uses).length === 0;

function readEntry(raw: string | null): (Counts & { at: number }) | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as { seconds?: unknown; uses?: unknown; at?: unknown };
    const uses: Record<string, number> = {};
    if (d.uses && typeof d.uses === "object")
      for (const [k, n] of Object.entries(d.uses)) if (typeof n === "number" && n > 0) uses[k] = Math.round(n);
    return {
      seconds: typeof d.seconds === "number" && d.seconds > 0 ? d.seconds : 0,
      uses,
      at: typeof d.at === "number" ? d.at : 0,
    };
  } catch {
    return null;
  }
}

export function createUsageStore(storage: Storage, tabId: string, now: () => number = Date.now) {
  const key = PREFIX + tabId;
  /** What this tab last wrote, to know what another tab took if the entry is gone. */
  let stored: Counts | null = null;
  return {
    /** This tab's written counts that another tab has taken since (null when none): to take off before going on. */
    taken(): Counts | null {
      if (!stored || storage.getItem(key) !== null) return null;
      const t = stored;
      stored = null;
      return t;
    },
    /** Keeps this tab's counts not yet sent (and that the tab still lives). */
    write(c: Counts) {
      try {
        if (empty(c)) {
          storage.removeItem(key);
          stored = null;
        } else {
          storage.setItem(key, JSON.stringify({ ...c, at: now() }));
          stored = { seconds: c.seconds, uses: { ...c.uses } };
        }
      } catch {
        // Private mode or a full store: the counts stay in memory, as they did before.
      }
    },
    /** The counts of tabs silent for STALE_MS, summed and removed so no other tab takes them too. */
    claim(): Counts {
      const out: Counts = { seconds: 0, uses: {} };
      try {
        const keys: string[] = [];
        for (let i = 0; i < storage.length; i++) {
          const k = storage.key(i);
          if (k && k.startsWith(PREFIX) && k !== key) keys.push(k);
        }
        for (const k of keys) {
          const e = readEntry(storage.getItem(k));
          if (e && now() - e.at < STALE_MS) continue;
          storage.removeItem(k);
          if (!e) continue;
          out.seconds += e.seconds;
          for (const [tool, n] of Object.entries(e.uses)) out.uses[tool] = (out.uses[tool] ?? 0) + n;
        }
      } catch {
        // No storage: nothing to bring back.
      }
      return out;
    },
  };
}
