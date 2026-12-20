/**
 * A best-effort guard against scraping: a fixed one-minute window of requests per client and kind of request,
 * kept in this server instance's memory. Each instance counts on its own and the counts are lost when it stops,
 * so this slows a scraper down rather than stopping it outright; that is accepted (no outside store).
 */

/** Requests allowed per client IP in one minute. Generous, so a whole class behind one school address is never
 * stopped; the words API, which a scraper would use to pull the book's words in bulk, is tighter. */
export const LIMITS = { page: 600, api: 600, words: 60 } as const;
export type LimitKind = keyof typeof LIMITS;
/** Most words one request to the words API may ask for; the album asks in pages of this many. */
export const WORDS_PER_ASK = 200;
export const WINDOW_MS = 60_000;
/** Above this many tracked clients, finished windows are dropped so memory stays small. */
const MAX_KEYS = 20_000;

type Slot = { start: number; count: number };

export type Verdict = { ok: true } | { ok: false; retryAfter: number };

export function createLimiter(limits: Record<LimitKind, number> = LIMITS, windowMs = WINDOW_MS) {
  const slots = new Map<string, Slot>();
  const prune = (now: number) => {
    for (const [k, s] of slots) if (now - s.start >= windowMs) slots.delete(k);
  };
  return {
    /** Counts one request from `client` of `kind`, and says whether it is within the limit. */
    hit(client: string, kind: LimitKind, now = Date.now()): Verdict {
      const key = `${kind}:${client}`;
      let s = slots.get(key);
      if (!s || now - s.start >= windowMs) {
        if (slots.size >= MAX_KEYS) prune(now);
        // Still full (many addresses within one window): the oldest key makes room, so memory stays bounded.
        if (slots.size >= MAX_KEYS) slots.delete(slots.keys().next().value!);
        s = { start: now, count: 0 };
        slots.set(key, s);
      }
      s.count += 1;
      if (s.count <= limits[kind]) return { ok: true };
      return { ok: false, retryAfter: Math.max(1, Math.ceil((s.start + windowMs - now) / 1000)) };
    },
    size: () => slots.size,
  };
}

/** Which limit a path falls under. */
export const kindOf = (pathname: string): LimitKind =>
  pathname.startsWith("/api/v1/words") ? "words" : pathname.startsWith("/api/") ? "api" : "page";
