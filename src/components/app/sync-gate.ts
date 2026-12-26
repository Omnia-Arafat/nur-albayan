/**
 * Small guards that keep the progress sync from asking the database more than it must (Supabase's free plan counts
 * every byte the database sends out). Kept apart from sync.tsx so they can be tested without a browser.
 */

/** A short fingerprint of a text (FNV-1a), so the last upload of each reader is remembered without keeping it whole. */
export function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${text.length}:${(h >>> 0).toString(36)}`;
}

/**
 * What was last sent for each reader, and the student the account answered with. A profile sent again unchanged (the
 * visit's first sync and the readers' sync both send the active reader; a page hidden twice) gets the same answer
 * without a request. Only the sync bookkeeping (`link`) is left out of the comparison: anything else that changed,
 * even a second of reading time, is sent.
 */
export function createSentLog() {
  const sent = new Map<string, { print: string; studentId: string }>();
  const printOf = (url: string, body: object) =>
    fingerprint(`${url}\n${JSON.stringify({ ...body, link: undefined })}`);
  return {
    /** The student the account gave for this very profile at this address, if it was the last thing sent. */
    answered(id: string, url: string, body: object): string | null {
      const last = sent.get(id);
      return last && last.print === printOf(url, body) ? last.studentId : null;
    },
    remember(id: string, url: string, body: object, studentId: string) {
      sent.set(id, { print: printOf(url, body), studentId });
    },
  };
}

/**
 * One answer shared by every caller for `freshMs`: the readers a teacher's account keeps are asked once as a page
 * opens, not once by each part of the sync. A failed answer (null) is not kept, so the next caller asks again;
 * `fresh` asks again at once (a reader the cached answer does not know may have been added since).
 */
export function sharedFor<T>(load: () => Promise<T | null>, freshMs: number, now: () => number = Date.now) {
  let held: { at: number; answer: Promise<T | null> } | null = null;
  return (fresh = false): Promise<T | null> => {
    if (!fresh && held && now() - held.at < freshMs) return held.answer;
    const mine = { at: now(), answer: load() };
    held = mine;
    void mine.answer.then((a) => {
      if (a === null && held === mine) held = null;
    });
    return mine.answer;
  };
}

/** JSON with every object's keys in order, so two copies that differ only in key order compare equal. */
export function stableJson(x: unknown): string {
  return JSON.stringify(x, (_k, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
        )
      : v,
  );
}

/**
 * What of a profile the account keeps beyond its progress (see progressKey), to tell whether sending it would change
 * anything.
 */
export type AccountCopy = {
  id: string;
  name: string;
  drafts: unknown;
  gameBest: unknown;
  album: unknown;
};

/**
 * True when the merged device profile holds nothing the account lacks: same device id, same progress (progressKey,
 * where reading time counts by the minute), same name, half-read challenges, best scores and album. Then it is not
 * sent; any doubt (keys in another order, a second more of reading) only means it is sent, as before.
 */
export function sameAsAccount<P extends AccountCopy>(merged: P, account: P, progressKey: (p: P) => string): boolean {
  if (merged.id !== account.id || progressKey(merged) !== progressKey(account)) return false;
  const rest = (p: P) => stableJson([p.name, p.drafts, p.gameBest, p.album]);
  return rest(merged) === rest(account);
}
