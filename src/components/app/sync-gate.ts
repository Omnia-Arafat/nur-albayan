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
