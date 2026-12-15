/**
 * The learner's session log and what is read from it: personal records (best day, best session) and how a
 * session or a stretch of days compares with the ones before. Pure functions; the log lives in the profile.
 */
import { z } from "zod";

export const logEntry = z.object({
  /** When the session ended (ISO). */
  at: z.string(),
  page: z.number(),
  points: z.number(),
  right: z.number(),
  wrong: z.number(),
});
export type LogEntry = z.infer<typeof logEntry>;

/** Sessions kept on the device: enough for months of lessons, small enough to stay light. */
export const LOG_CAP = 500;

const DAY = 86_400_000;

const byTime = (a: LogEntry, b: LogEntry) => a.at.localeCompare(b.at);

export const appendLog = (log: LogEntry[], entry: LogEntry) => [...log, entry].sort(byTime).slice(-LOG_CAP);

/** The same session seen twice (on the device and in the account): same page, ended within two minutes. */
const same = (a: LogEntry, b: LogEntry) =>
  a.page === b.page && Math.abs(Date.parse(a.at) - Date.parse(b.at)) < 2 * 60_000;

export function mergeLogs(a: LogEntry[], b: LogEntry[]) {
  const out = [...a];
  for (const e of b) if (!out.some((x) => same(x, e))) out.push(e);
  return out.sort(byTime).slice(-LOG_CAP);
}

export type Totals = { sessions: number; points: number; right: number; wrong: number; accuracy: number };

export function totalsOf(entries: LogEntry[]): Totals {
  const points = entries.reduce((n, e) => n + e.points, 0);
  const right = entries.reduce((n, e) => n + e.right, 0);
  const wrong = entries.reduce((n, e) => n + e.wrong, 0);
  return { sessions: entries.length, points, right, wrong, accuracy: right + wrong ? right / (right + wrong) : 0 };
}

/** A stretch's totals per session, so a week of many sessions compares fairly with one session. */
export function perSession(t: Totals): Totals {
  if (!t.sessions) return t;
  return {
    sessions: t.sessions,
    points: Math.round(t.points / t.sessions),
    right: Math.round(t.right / t.sessions),
    wrong: Math.round(t.wrong / t.sessions),
    accuracy: t.accuracy,
  };
}

const within = (log: LogEntry[], from: number, to: number) =>
  log.filter((e) => {
    const t = Date.parse(e.at);
    return t > from && t <= to;
  });

/** This stretch of `days` days up to now, and the stretch of the same length before it. */
export function stretch(log: LogEntry[], days: number, now = new Date()) {
  const end = now.getTime();
  return {
    now: totalsOf(within(log, end - days * DAY, end)),
    before: totalsOf(within(log, end - 2 * days * DAY, end - days * DAY)),
  };
}

/** Local day of an entry (YYYY-MM-DD). */
const dayOf = (at: string) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** How a stretch or a session is weighed: points, or right words when points are hidden. */
export type Measure = "points" | "right";

export function personalBests(log: LogEntry[], measure: Measure) {
  const days = new Map<string, LogEntry[]>();
  for (const e of log) days.set(dayOf(e.at), [...(days.get(dayOf(e.at)) ?? []), e]);
  let bestDay: { day: string; totals: Totals } | null = null;
  for (const [day, entries] of days) {
    const t = totalsOf(entries);
    if (t[measure] > 0 && (!bestDay || t[measure] > bestDay.totals[measure])) bestDay = { day, totals: t };
  }
  let bestSession: LogEntry | null = null;
  for (const e of log) if (e[measure] > 0 && (!bestSession || e[measure] > bestSession[measure])) bestSession = e;
  return { bestDay, bestSession };
}

/**
 * A finished session against the one before it and the sessions of the week and month before it
 * (per session). `entry` is the last one in the log.
 */
export function sessionCompare(log: LogEntry[], entry: LogEntry, measure: Measure) {
  const before = log.filter((e) => e !== entry && e.at < entry.at);
  const end = Date.parse(entry.at);
  const prev = before.at(-1) ?? null;
  const week = totalsOf(within(before, end - 7 * DAY, end));
  const month = totalsOf(within(before, end - 30 * DAY, end));
  const best = before.every((e) => e[measure] < entry[measure]) && entry[measure] > 0 && before.length > 0;
  return { prev, week: perSession(week), month: perSession(month), best, first: before.length === 0 };
}

/** The one line a learner hears after a session: the brightest true thing, never a step back. */
export function cheerKey(entry: LogEntry, cmp: ReturnType<typeof sessionCompare>, measure: Measure) {
  if (cmp.first) return { key: "summary.first" };
  if (cmp.best) return { key: measure === "points" ? "summary.bestPoints" : "summary.bestRight" };
  const prev = cmp.prev!;
  const acc = (e: { right: number; wrong: number }) => (e.right + e.wrong ? e.right / (e.right + e.wrong) : 0);
  if (entry[measure] > prev[measure])
    return {
      key: measure === "points" ? "summary.morePoints" : "summary.moreRight",
      n: entry[measure] - prev[measure],
    };
  if (acc(entry) > acc(prev)) return { key: "summary.moreAccurate" };
  if (entry.wrong < prev.wrong) return { key: "summary.fewerMistakes", n: prev.wrong - entry.wrong };
  if (cmp.week.sessions && entry[measure] > cmp.week[measure]) return { key: "summary.aboveWeek" };
  return { key: "summary.keepGoing" };
}
