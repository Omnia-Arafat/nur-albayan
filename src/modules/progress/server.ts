import "server-only";

import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { applySession, masteryStep, pointsFor, summarize, withMastery } from "@/modules/scoring/engine";
import { type ScoringRules, scoringRules } from "@/modules/scoring/profile";

import { dayKey } from "./local";
import { LOG_CAP, type LogEntry } from "./records";

/**
 * One graded read. `cardTypeKey` is the kind the card was dealt as (drawn at random for each session on the device);
 * without it the item's own kind counts.
 */
export type GradedRead = {
  itemId: string;
  result: "correct" | "wrong";
  occurredAt?: Date;
  cardTypeKey?: string;
  /** A speed card read after its timer ran out. */
  timedOut?: boolean;
  /** Read with "no penalty", so a miss costs nothing. */
  noPenalty?: boolean;
};

/** The default scoring profile, with its id (stored on every session so scores can be recomputed). */
export async function defaultScoring(db: Db): Promise<{ id: string; rules: ScoringRules }> {
  const [p] = await db
    .select()
    .from(s.scoringProfiles)
    .where(eq(s.scoringProfiles.isDefault, true))
    .orderBy(desc(s.scoringProfiles.version))
    .limit(1);
  if (!p) throw new Error("no default scoring profile");
  return { id: p.id, rules: scoringRules.parse(p.rules) };
}

/**
 * Store one finished card session for a student (graded by them or by a teacher) and fold it into
 * the student's lesson record, mistake bank and streak, with the same engine the device uses.
 * `clientSessionId` makes an upload safe to repeat: a session already stored is skipped.
 */
export async function recordSession(
  db: Db,
  input: {
    studentId: string;
    lessonId: string;
    reads: GradedRead[];
    gradedBy: "self" | "teacher";
    graderProfileId: string | null;
    clientSessionId: string;
    settings?: Record<string, unknown>;
    /** Right reads in a row that master a word for this student's class (lesson.masteryCount), if set. */
    masteryCount?: number;
    at?: Date;
  },
) {
  const at = input.at ?? new Date();
  const scoring = await defaultScoring(db);
  const scoringProfileId = scoring.id;
  const rules = input.masteryCount ? withMastery(scoring.rules, input.masteryCount) : scoring.rules;
  return db.transaction(async (tx) => {
    const [dupe] = await tx
      .select({ id: s.sessions.id })
      .from(s.sessions)
      .where(eq(s.sessions.clientSessionId, input.clientSessionId));
    if (dupe) return { sessionId: dupe.id, duplicate: true };

    const itemIds = [...new Set(input.reads.map((r) => r.itemId))];
    const itemRows = itemIds.length
      ? await tx
          .select({ id: s.items.id, cardTypeKey: s.items.cardTypeKey, lessonId: s.lessonSections.lessonId })
          .from(s.items)
          .innerJoin(s.lessonSections, eq(s.items.sectionId, s.lessonSections.id))
          .where(inArray(s.items.id, itemIds))
      : [];
    const byId = new Map(itemRows.map((r) => [r.id, r]));
    const reads = input.reads.filter((r) => byId.get(r.itemId)?.lessonId === input.lessonId);
    const scored = reads.map((r) => ({
      surface: "card" as const,
      cardTypeKey: r.cardTypeKey && r.cardTypeKey in rules.cardTypes ? r.cardTypeKey : byId.get(r.itemId)!.cardTypeKey,
      result: r.result,
      gradedBy: input.gradedBy,
      ...(r.timedOut ? { timedOut: true } : {}),
      ...(r.noPenalty ? { noPenalty: true } : {}),
    }));

    const [session] = await tx
      .insert(s.sessions)
      .values({
        studentId: input.studentId,
        lessonId: input.lessonId,
        scoringProfileId,
        settingsSnapshot: input.settings ?? {},
        clientSessionId: input.clientSessionId,
        startedAt: reads[0]?.occurredAt ?? at,
        finishedAt: at,
      })
      .returning({ id: s.sessions.id });
    if (reads.length)
      await tx.insert(s.attempts).values(
        reads.map((r, i) => ({
          sessionId: session.id,
          itemId: r.itemId,
          surface: "card" as const,
          result: r.result,
          points: pointsFor(rules, scored[i]),
          gradedBy: input.gradedBy,
          graderProfileId: input.graderProfileId,
          clientEventId: `${input.clientSessionId}:${i}`,
          occurredAt: r.occurredAt ?? at,
        })),
      );

    const summary = summarize(rules, scored);
    const key = and(eq(s.lessonRecords.studentId, input.studentId), eq(s.lessonRecords.lessonId, input.lessonId));
    const [prev] = await tx.select().from(s.lessonRecords).where(key);
    const next = applySession(
      prev ?? { bestScore: 0, latestScore: 0, cumulativeScore: 0, stars: 0, completedCount: 0 },
      summary,
    );
    const row = { ...next, accuracy: summary.accuracy.toFixed(4), lastStudiedAt: at };
    if (prev) await tx.update(s.lessonRecords).set(row).where(key);
    else await tx.insert(s.lessonRecords).values({ studentId: input.studentId, lessonId: input.lessonId, ...row });

    for (const r of reads) {
      const k = and(eq(s.mistakeBank.studentId, input.studentId), eq(s.mistakeBank.itemId, r.itemId));
      const [m] = await tx.select().from(s.mistakeBank).where(k);
      if (!m && r.result === "correct") continue;
      const step = masteryStep(
        rules,
        { missCount: m?.missCount ?? 0, correctStreak: m?.correctStreak ?? 0, mastered: Boolean(m?.masteredAt) },
        r.result,
      );
      const values = {
        missCount: step.missCount,
        correctStreak: step.correctStreak,
        lastMissedAt: r.result === "wrong" ? (r.occurredAt ?? at) : (m?.lastMissedAt ?? null),
        masteredAt: step.mastered ? (m?.masteredAt ?? at) : null,
      };
      if (m) await tx.update(s.mistakeBank).set(values).where(k);
      else
        await tx
          .insert(s.mistakeBank)
          .values({ studentId: input.studentId, itemId: r.itemId, lessonId: input.lessonId, ...values });
    }

    const today = dayKey(at);
    // Words read with a teacher count as effort too (a device that syncs keeps the larger count).
    if (reads.length)
      await tx
        .insert(s.effortDays)
        .values({ studentId: input.studentId, day: today, words: reads.length })
        .onConflictDoUpdate({
          target: [s.effortDays.studentId, s.effortDays.day],
          set: { words: sql`${s.effortDays.words} + excluded.words` },
        });
    const right = [...new Set(reads.filter((r) => r.result === "correct").map((r) => r.itemId))];
    if (right.length)
      await tx
        .insert(s.albumWords)
        .values(right.map((itemId) => ({ studentId: input.studentId, itemId, addedOn: today })))
        .onConflictDoNothing();
    const [st] = await tx.select().from(s.streaks).where(eq(s.streaks.studentId, input.studentId));
    const yesterday = dayKey(new Date(at.getTime() - 86_400_000));
    const current = st?.lastActiveDay === today ? st.current : st?.lastActiveDay === yesterday ? st.current + 1 : 1;
    const streak = { current, longest: Math.max(st?.longest ?? 0, current), lastActiveDay: today };
    if (st) await tx.update(s.streaks).set(streak).where(eq(s.streaks.studentId, input.studentId));
    else await tx.insert(s.streaks).values({ studentId: input.studentId, ...streak });

    return { sessionId: session.id, duplicate: false, summary };
  });
}

/**
 * A student's finished sessions as the device logs them (records.ts), oldest first: the page, the points
 * and the right and wrong reads of each. Sessions graded in a class or by a teacher are kept here.
 */
export async function sessionLog(db: Db, studentId: string, limit = LOG_CAP): Promise<LogEntry[]> {
  const rows = await db
    .select({
      at: s.sessions.finishedAt,
      page: s.lessons.bookPage,
      points: sql<number>`coalesce(sum(${s.attempts.points}), 0)`,
      right: sql<number>`count(${s.attempts.id}) filter (where ${s.attempts.result} = 'correct')`,
      wrong: sql<number>`count(${s.attempts.id}) filter (where ${s.attempts.result} = 'wrong')`,
    })
    .from(s.sessions)
    .innerJoin(s.lessons, eq(s.lessons.id, s.sessions.lessonId))
    .leftJoin(s.attempts, eq(s.attempts.sessionId, s.sessions.id))
    .where(and(eq(s.sessions.studentId, studentId), isNotNull(s.sessions.finishedAt)))
    .groupBy(s.sessions.id, s.sessions.finishedAt, s.lessons.bookPage)
    .orderBy(desc(s.sessions.finishedAt))
    .limit(limit);
  return rows
    .map((r) => ({
      at: r.at!.toISOString(),
      page: r.page,
      points: Math.max(0, Number(r.points)),
      right: Number(r.right),
      wrong: Number(r.wrong),
    }))
    .reverse();
}
