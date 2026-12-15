/**
 * Progress kept on the device, so the app works with no account (plan §8).
 * Several learners can share a device: each has a local profile with its own records.
 * Pure functions over a plain object; the browser store (store.ts) persists it.
 */
import { z } from "zod";

import {
  applySession,
  emptyRecord,
  masteryStep,
  type ScoredAttempt,
  type SessionSummary,
  summarize,
} from "@/modules/scoring/engine";
import { scriptOf } from "@/modules/book/text";
import { mergeBest } from "@/modules/games/rewards";
import type { ScoringRules } from "@/modules/scoring/profile";

import { appendLog, logEntry, mergeLogs } from "./records";

const record = z.object({
  bestScore: z.number(),
  latestScore: z.number(),
  cumulativeScore: z.number(),
  stars: z.number(),
  completedCount: z.number(),
});

const segment = z.object({ text: z.string(), role: z.string(), cellBreakAfter: z.boolean().optional() });

const mistake = z.object({
  itemId: z.string(),
  bookPage: z.number(),
  segments: z.array(segment),
  /** Uthmani for a Qur'anic word. Older records have none: see scriptOfMistake. */
  script: z.enum(["naskh", "uthmani"]).optional(),
  /** The word's card id in nur-albayan-dataset (p043-r01-i1), drawn as the book prints it. Older records have none. */
  card: z.string().optional(),
  missCount: z.number(),
  correctStreak: z.number(),
  mastered: z.boolean(),
  /** Taken out of the bank by hand (a teacher's call), not by reading it right: it earns no mastery. */
  removed: z.boolean().optional(),
  updatedAt: z.string(),
});

/** One card's grade in a challenge, as a half-read challenge keeps it (see CardRead). */
const cardRead = z.object({
  itemId: z.string(),
  cardTypeKey: z.string(),
  segments: z.array(z.object({ text: z.string(), role: z.string() })),
  script: z.enum(["naskh", "uthmani"]).optional(),
  card: z.string().optional(),
  result: z.enum(["correct", "wrong"]),
  gradedBy: z.enum(["self", "teacher"]),
  timedOut: z.boolean().optional(),
  noPenalty: z.boolean().optional(),
});

export const draftEntry = z.object({
  deck: z.array(z.object({ id: z.string(), type: z.string() })),
  i: z.number(),
  reads: z.array(cardRead),
  at: z.string(),
});

export const localProfile = z.object({
  id: z.string(),
  name: z.string(),
  avatar: z.object({ kind: z.enum(["letter", "icon"]), value: z.string() }),
  colorTokenKey: z.string(),
  createdAt: z.string(),
  records: z.record(z.string(), record).default({}),
  mistakes: z.record(z.string(), mistake).default({}),
  badges: z.array(z.string()).default([]),
  /** Days the learner read, as YYYY-MM-DD in local time. */
  days: z.array(z.string()).default([]),
  /** Pages finished per day, for the daily goal. */
  pagesByDay: z.record(z.string(), z.number()).default({}),
  peaks: z.number().default(0),
  /** Effort by day (YYYY-MM-DD): seconds spent reading and words read, for "what I have built". */
  effort: z.record(z.string(), z.object({ seconds: z.number(), words: z.number() })).default({}),
  /** The words album: every word read right, by item id, with its book page and the day it went in. */
  album: z.record(z.string(), z.object({ page: z.number(), at: z.string() })).default({}),
  /** The last placement test: the page it suggests starting from, and how many of its cards were read right. */
  placement: z.object({ at: z.string(), start: z.number(), right: z.number(), total: z.number() }).optional(),
  /** Points won in games (word wall, ladder); they count toward the level like lesson points. */
  gamePoints: z.number().default(0),
  /** Best round score in the treasure and fishing games, by game and page ("treasure:5"). A sync keeps the higher score of each. */
  gameBest: z.record(z.string(), z.number()).default({}),
  /**
   * A page read in short sessions (setting lesson.sessionLength): how many of its cards are read so far and
   * those reads. The page counts as read (record, stars, levels) only once every card is covered.
   * Kept on the device; a sync keeps it as it is.
   */
  passes: z
    .record(
      z.string(),
      z.object({
        covered: z.number(),
        reads: z.array(
          z.object({
            cardTypeKey: z.string(),
            result: z.enum(["correct", "wrong"]),
            gradedBy: z.enum(["self", "teacher"]),
            timedOut: z.boolean().optional(),
            noPenalty: z.boolean().optional(),
          }),
        ),
      }),
    )
    .default({}),
  /**
   * A lesson challenge left half read (setting lesson.leaveMode "resume"), by book page: its cards in order with
   * the kind each was dealt, where the learner was, and the grades so far. Saved after every card; when the
   * challenge ends or starts over it becomes an empty deck for a while, so a sync does not bring back an older copy.
   * The account keeps them too (a sync keeps the newer of each page), so the learner goes on from any device.
   */
  drafts: z.record(z.string(), draftEntry).default({}),
  /** Every finished lesson session (newest last, capped): personal records and comparisons (records.ts). */
  log: z.array(logEntry).default([]),
  settings: z.record(z.string(), z.unknown()).default({}),
  /** When the learner last changed their settings, picture or colour: on a sync the newer side wins. */
  prefsAt: z.string().optional(),
  /**
   * Set once the learner keeps this profile in an account: the student it saves to, and the pages and
   * words the account held at the last sync (so a page a teacher started over goes here too).
   */
  link: z
    .object({
      studentId: z.string(),
      pages: z.array(z.string()).default([]),
      words: z.array(z.string()).default([]),
      at: z.string(),
    })
    .optional(),
  /**
   * A class student a teacher reads with on their device: their record comes from the class and goes back to it
   * (the teacher's own readers are kept in the teacher's account instead).
   */
  room: z.object({ classroomId: z.string(), studentId: z.string(), className: z.string() }).optional(),
});
export type LocalProfile = z.infer<typeof localProfile>;
export type Mistake = z.infer<typeof mistake>;

export const deviceState = z.object({
  v: z.literal(1),
  activeId: z.string().nullable(),
  profiles: z.array(localProfile),
});
export type DeviceState = z.infer<typeof deviceState>;

export const emptyState: DeviceState = { v: 1, activeId: null, profiles: [] };

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function newProfile(
  id: string,
  name: string,
  avatar: LocalProfile["avatar"],
  colorTokenKey: string,
  now = new Date(),
): LocalProfile {
  return localProfile.parse({ id, name, avatar, colorTokenKey, createdAt: now.toISOString() });
}

export const active = (s: DeviceState) => s.profiles.find((p) => p.id === s.activeId) ?? s.profiles[0] ?? null;

/** Days in a row up to today (or yesterday, so the streak survives until the learner reads today). */
export function streakOf(p: LocalProfile, today = new Date()): number {
  const set = new Set(p.days);
  const d = new Date(today);
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Adds reading time or words read to today's effort. */
export function addEffort(p: LocalProfile, add: { seconds?: number; words?: number }, now = new Date()): LocalProfile {
  const day = dayKey(now);
  const was = p.effort[day] ?? { seconds: 0, words: 0 };
  // Any word read (a lesson, the mistakes bank, a game) makes it a reading day, so it keeps the streak.
  const read = (add.words ?? 0) > 0 && !p.days.includes(day);
  return {
    ...p,
    ...(read ? { days: [...p.days, day] } : {}),
    effort: {
      ...p.effort,
      [day]: { seconds: was.seconds + (add.seconds ?? 0), words: was.words + (add.words ?? 0) },
    },
  };
}

/** Puts words read right into the album (a word already there keeps its first day). */
export function addToAlbum(p: LocalProfile, words: { itemId: string; bookPage: number }[], now = new Date()) {
  const fresh = words.filter((w) => !p.album[w.itemId]);
  if (!fresh.length) return p;
  const at = dayKey(now);
  return { ...p, album: { ...p.album, ...Object.fromEntries(fresh.map((w) => [w.itemId, { page: w.bookPage, at }])) } };
}

/** All the effort so far: time, words and the days the learner read. */
export function effortTotals(p: LocalProfile) {
  const all = Object.values(p.effort);
  return {
    seconds: all.reduce((n, e) => n + e.seconds, 0),
    words: all.reduce((n, e) => n + e.words, 0),
    days: new Set([...p.days, ...Object.keys(p.effort).filter((d) => p.effort[d].words > 0)]).size,
  };
}

export const totalStars = (p: LocalProfile) => Object.values(p.records).reduce((n, r) => n + r.stars, 0);

/**
 * One card's grade in a challenge. `card` is the dataset card id, when the word comes from nur-albayan-dataset;
 * `timedOut` marks a speed card read after its timer ran out; `noPenalty` a lesson run with "no penalty", where a
 * miss costs nothing.
 */
export type CardRead = z.infer<typeof cardRead>;
export type Draft = LocalProfile["drafts"][string];

/** The profile with this page's half-read challenge kept (or, with null, marked done: an empty deck). */
export function withDraft(p: LocalProfile, page: number, draft: Draft | null, now = new Date()): LocalProfile {
  const done = { deck: [], i: 0, reads: [], at: now.toISOString() };
  return { ...p, drafts: mergeDrafts({ ...p.drafts, [String(page)]: draft ?? done }, {}, now) };
}

/** How long a finished challenge's empty deck is kept, so that older copies elsewhere give way to it. */
const DONE_KEPT_DAYS = 60;

/** Two sides' half-read challenges: the newer of each page wins; finished ones are let go after a while. */
export function mergeDrafts(
  a: Record<string, Draft>,
  b: Record<string, Draft>,
  now = new Date(),
): Record<string, Draft> {
  const out: Record<string, Draft> = {};
  const edge = new Date(now.getTime() - DONE_KEPT_DAYS * 86_400_000).toISOString();
  for (const page of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[page];
    const y = b[page];
    const newer = !x ? y : !y ? x : y.at > x.at ? y : x;
    if (newer && (newer.deck.length > 0 || newer.at > edge)) out[page] = newer;
  }
  return out;
}

/**
 * Fold a finished lesson session into the profile: record, mistake bank, reading day.
 * `part` is given when the session read only some of the page's cards (a short session): the page's
 * record waits until the sessions together have covered every card, then counts all their reads.
 */
export function finishLesson(
  p: LocalProfile,
  rules: ScoringRules,
  bookPage: number,
  reads: CardRead[],
  now = new Date(),
  part?: { cards: number; total: number },
): {
  profile: LocalProfile;
  summary: SessionSummary;
  missed: CardRead[];
  /** Set while the page is still being read in parts: cards covered so far, of all its cards. */
  pass?: { covered: number; total: number };
} {
  const attempts: ScoredAttempt[] = reads.map((r) => ({
    surface: "card",
    cardTypeKey: r.cardTypeKey,
    result: r.result,
    gradedBy: r.gradedBy,
    timedOut: r.timedOut,
    noPenalty: r.noPenalty,
  }));
  const summary = summarize(rules, attempts);
  const key = String(bookPage);
  const before = p.passes[key];
  const covered = (before?.covered ?? 0) + (part?.cards ?? 0);
  const partial = !!part && covered < part.total;
  const passes = { ...p.passes };
  delete passes[key];
  if (partial) {
    const kept = attempts.map(({ cardTypeKey, result, gradedBy, timedOut, noPenalty }) => ({
      cardTypeKey,
      result,
      gradedBy,
      timedOut,
      noPenalty,
    }));
    passes[key] = { covered, reads: [...(before?.reads ?? []), ...kept] };
  }
  const whole = before
    ? summarize(rules, [...before.reads.map((r) => ({ ...r, surface: "card" as const })), ...attempts])
    : summary;
  const records = partial ? p.records : { ...p.records, [key]: applySession(p.records[key] ?? emptyRecord, whole) };
  const mistakes = { ...p.mistakes };
  for (const r of reads) {
    const prev = mistakes[r.itemId];
    if (!prev && r.result === "correct") continue;
    const base = prev ?? { missCount: 0, correctStreak: 0, mastered: false };
    const step = masteryStep(rules, base, r.result);
    mistakes[r.itemId] = {
      ...step,
      itemId: r.itemId,
      bookPage,
      segments: r.segments,
      script: r.script,
      card: r.card ?? prev?.card,
      updatedAt: now.toISOString(),
    };
  }
  const day = dayKey(now);
  const days = p.days.includes(day) ? p.days : [...p.days, day];
  const pagesByDay = partial ? p.pagesByDay : { ...p.pagesByDay, [day]: (p.pagesByDay[day] ?? 0) + 1 };
  const missed = reads
    .filter((r) => r.result === "wrong")
    .filter((r, i, all) => all.findIndex((x) => x.itemId === r.itemId) === i);
  const right = reads.filter((r) => r.result === "correct" && !r.timedOut).map((r) => ({ itemId: r.itemId, bookPage }));
  const log = appendLog(p.log, {
    at: now.toISOString(),
    page: bookPage,
    points: summary.score,
    right: summary.correct,
    wrong: summary.wrong,
  });
  const profile = addToAlbum(
    addEffort({ ...p, records, mistakes, days, pagesByDay, passes, log }, { words: reads.length }, now),
    right,
    now,
  );
  return { profile, summary, missed, ...(partial && part ? { pass: { covered, total: part.total } } : {}) };
}

/** Takes a word out of the bank by hand. `undo` puts it back as it was. */
export function removeMistake(p: LocalProfile, itemId: string, now = new Date()) {
  const m = p.mistakes[itemId];
  if (!m || m.mastered) return p;
  return {
    ...p,
    mistakes: { ...p.mistakes, [itemId]: { ...m, mastered: true, removed: true, updatedAt: now.toISOString() } },
  };
}

export function restoreMistake(p: LocalProfile, before: Mistake) {
  return { ...p, mistakes: { ...p.mistakes, [before.itemId]: before } };
}

/** One review read of a banked word. */
export function reviewMistake(
  p: LocalProfile,
  rules: ScoringRules,
  itemId: string,
  result: "correct" | "wrong",
  now = new Date(),
) {
  const m = p.mistakes[itemId];
  if (!m) return p;
  const step = masteryStep(rules, m, result);
  const next = { ...p, mistakes: { ...p.mistakes, [itemId]: { ...m, ...step, updatedAt: now.toISOString() } } };
  const read = addEffort(next, { words: 1 }, now);
  return result === "correct" ? addToAlbum(read, [{ itemId, bookPage: m.bookPage }], now) : read;
}

/**
 * One graded word in a word game: its points go to the game total, and a miss goes to the mistake bank
 * (a right read of a banked word counts toward mastering it), so games are reading practice too.
 */
export function gameRead(
  p: LocalProfile,
  rules: ScoringRules,
  read: {
    itemId: string;
    bookPage: number;
    segments: { text: string; role: string }[];
    script?: "naskh" | "uthmani";
    card?: string;
    result: "correct" | "wrong";
  },
  points: number,
  now = new Date(),
): LocalProfile {
  const prev = p.mistakes[read.itemId];
  const mistakes =
    !prev && read.result === "correct"
      ? p.mistakes
      : {
          ...p.mistakes,
          [read.itemId]: {
            ...masteryStep(rules, prev ?? { missCount: 0, correctStreak: 0, mastered: false }, read.result),
            itemId: read.itemId,
            bookPage: prev?.bookPage ?? read.bookPage,
            segments: prev?.segments ?? read.segments,
            script: prev?.script ?? read.script,
            card: prev?.card ?? read.card,
            updatedAt: now.toISOString(),
          },
        };
  const next = addEffort({ ...p, gamePoints: p.gamePoints + points, mistakes }, { words: 1 }, now);
  return read.result === "correct" ? addToAlbum(next, [read], now) : next;
}

/** The script a banked word is drawn in: as stored, or read from its marks for records kept before it was. */
export const scriptOfMistake = (m: { segments: { text: string; role: string }[]; script?: "naskh" | "uthmani" }) =>
  m.script ?? scriptOf(m.segments, "naskh");

export const openMistakes = (p: LocalProfile) => Object.values(p.mistakes).filter((m) => !m.mastered);
export const masteredCount = (p: LocalProfile) =>
  Object.values(p.mistakes).filter((m) => m.mastered && !m.removed).length;

type Criteria = { type: string; count?: number; minStars?: number };
export type BadgeRule = { key: string; criteria: unknown };

/** Badges whose criteria the profile now meets. Rules are data (badges.criteria). */
export function earnedBadges(p: LocalProfile, badges: BadgeRule[], today = new Date()): string[] {
  const recs = Object.values(p.records);
  const value = (c: Criteria): number => {
    switch (c.type) {
      case "lessons_completed":
        return recs.filter((r) => r.completedCount > 0).length;
      case "lessons_with_stars":
        return recs.filter((r) => r.stars >= (c.minStars ?? 0)).length;
      case "streak_days":
        return streakOf(p, today);
      case "words_mastered":
        return masteredCount(p);
      case "ladder_peaks":
        return p.peaks;
      default:
        return 0;
    }
  };
  return badges.filter((b) => value(b.criteria as Criteria) >= ((b.criteria as Criteria).count ?? 1)).map((b) => b.key);
}

/**
 * Brings the account's copy into a device profile. Values only grow (the better score, the higher
 * count, the union of days and badges), except where the account dropped something it held at the last
 * sync: a page a teacher started over, or a word they cleared, goes from the device too.
 */
/** Settings that belong to the device, not the learner: never sent to the account, never taken from it. */
export const DEVICE_SETTINGS = ["sound.volume"] as const;
const deviceOnly = (key: string) => (DEVICE_SETTINGS as readonly string[]).includes(key);
/** A profile's settings without the device's own (what the account keeps). */
export const learnerSettings = (settings: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(settings).filter(([k]) => !deviceOnly(k)));

export function mergeRemote(local: LocalProfile, remote: LocalProfile): LocalProfile {
  const was = { pages: new Set(local.link?.pages ?? []), words: new Set(local.link?.words ?? []) };
  const records: LocalProfile["records"] = {};
  for (const page of new Set([...Object.keys(local.records), ...Object.keys(remote.records)])) {
    const a = local.records[page];
    const b = remote.records[page];
    if (!b) {
      if (a && !was.pages.has(page)) records[page] = a;
      continue;
    }
    records[page] = a
      ? {
          bestScore: Math.max(a.bestScore, b.bestScore),
          latestScore: a.latestScore,
          cumulativeScore: Math.max(a.cumulativeScore, b.cumulativeScore),
          stars: Math.max(a.stars, b.stars),
          completedCount: Math.max(a.completedCount, b.completedCount),
        }
      : b;
  }
  const mistakes: LocalProfile["mistakes"] = {};
  for (const id of new Set([...Object.keys(local.mistakes), ...Object.keys(remote.mistakes)])) {
    const a = local.mistakes[id];
    const b = remote.mistakes[id];
    if (!b) {
      if (a && !was.words.has(id)) mistakes[id] = a;
      continue;
    }
    if (!a) {
      mistakes[id] = b;
      continue;
    }
    const newer = a.updatedAt >= b.updatedAt ? a : b;
    mistakes[id] = {
      ...newer,
      missCount: Math.max(a.missCount, b.missCount),
      mastered: a.mastered || b.mastered,
      removed: a.removed || b.removed || undefined,
      segments: a.segments.length ? a.segments : b.segments,
      script: newer.script ?? a.script ?? b.script,
      card: newer.card ?? a.card ?? b.card,
    };
  }
  const pagesByDay = { ...remote.pagesByDay };
  for (const [d, n] of Object.entries(local.pagesByDay)) pagesByDay[d] = Math.max(n, pagesByDay[d] ?? 0);
  const effort = { ...remote.effort };
  for (const [d, e] of Object.entries(local.effort)) {
    const r = effort[d];
    effort[d] = r ? { seconds: Math.max(e.seconds, r.seconds), words: Math.max(e.words, r.words) } : e;
  }
  const album = { ...remote.album };
  for (const [id, w] of Object.entries(local.album)) if (!album[id] || w.at < album[id].at) album[id] = w;
  // Settings, picture and colour: the side changed last wins; the device keeps its own settings (the volume).
  const remoteNewer = Boolean(remote.prefsAt) && (!local.prefsAt || remote.prefsAt! > local.prefsAt);
  const prefs = remoteNewer
    ? {
        avatar: remote.avatar,
        colorTokenKey: remote.colorTokenKey,
        prefsAt: remote.prefsAt,
        settings: {
          ...learnerSettings(remote.settings),
          ...Object.fromEntries(Object.entries(local.settings).filter(([k]) => deviceOnly(k))),
        },
      }
    : {};
  const placement =
    local.placement && remote.placement
      ? local.placement.at >= remote.placement.at
        ? local.placement
        : remote.placement
      : (local.placement ?? remote.placement);
  return {
    ...local,
    ...prefs,
    // The account's name is the learner's name everywhere (a teacher's class, the leaderboard).
    name: remote.name || local.name,
    placement,
    records,
    mistakes,
    badges: [...new Set([...local.badges, ...remote.badges])],
    days: [...new Set([...local.days, ...remote.days])].sort(),
    gameBest: mergeBest(local.gameBest ?? {}, remote.gameBest ?? {}),
    pagesByDay,
    effort,
    album,
    log: mergeLogs(local.log, remote.log),
    drafts: mergeDrafts(local.drafts, remote.drafts),
    peaks: Math.max(local.peaks, remote.peaks),
    gamePoints: Math.max(local.gamePoints, remote.gamePoints),
  };
}

/** The link after a successful upload: the account now holds everything this profile has. */
export const linkedTo = (p: LocalProfile, studentId: string, now = new Date()): LocalProfile => ({
  ...p,
  link: { studentId, pages: Object.keys(p.records), words: Object.keys(p.mistakes), at: now.toISOString() },
});

/** A profile's progress without its sync bookkeeping, to tell whether anything new needs saving. */
export const progressKey = (p: LocalProfile) =>
  JSON.stringify([
    p.records,
    p.mistakes,
    p.badges,
    p.days,
    p.pagesByDay,
    p.gamePoints,
    p.peaks,
    p.placement?.at,
    p.prefsAt,
    Object.keys(p.album).length,
    // Reading time counts by the minute, so it is saved about once a minute while the learner reads.
    Object.entries(p.effort).map(([d, e]) => [d, Math.floor(e.seconds / 60), e.words]),
  ]);

/** A device backup file: what "Back up this device" saves, and "Restore" reads. */
export const deviceBackup = z.object({
  kind: z.literal("nur-albayan.device-backup"),
  savedAt: z.string(),
  device: deviceState,
});
export type DeviceBackup = z.infer<typeof deviceBackup>;

export const backupOf = (state: DeviceState, now = new Date()): DeviceBackup => ({
  kind: "nur-albayan.device-backup",
  savedAt: now.toISOString(),
  device: state,
});

/**
 * Brings a backup into this device without losing anything: a profile already here keeps the better of
 * each record (as when two devices sync), and new profiles are added. Returns the new state and how many
 * profiles were added or merged.
 */
export function restoreBackup(state: DeviceState, backup: DeviceBackup) {
  const profiles = [...state.profiles];
  let added = 0;
  let merged = 0;
  for (const p of backup.device.profiles) {
    const i = profiles.findIndex((x) => x.id === p.id);
    if (i < 0) {
      // Account links belong to the device that made them; the restored copy syncs again once kept.
      profiles.push({ ...p, link: undefined });
      added++;
    } else {
      const here = profiles[i];
      profiles[i] = { ...mergeRemote({ ...here, link: undefined }, p), link: here.link, settings: here.settings };
      merged++;
    }
  }
  return { state: { ...state, profiles, activeId: state.activeId ?? profiles[0]?.id ?? null }, added, merged };
}
