import "server-only";

import { and, countDistinct, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { today } from "@/modules/usage/service";
import { isGame, MIN_GROUP, RARE_SHARE, TOOLS } from "@/modules/usage/tools";

import {
  EMPTY_CARD,
  inLocale,
  type NoticeInput,
  readConditions,
  recipients,
  storedConditions,
  type TeacherCardInput,
  type TeacherFacts,
  type TeacherNotice,
} from "./shared";

const daysAgo = (n: number) => today(new Date(Date.now() - n * 86_400_000));

/* ---------- facts ---------- */

/** Every active teacher (the teacher role) with what they wrote on their card and what the site has counted. */
export async function teacherFacts(db: Db): Promise<TeacherFacts[]> {
  const people = await db
    .select({ id: s.profiles.id, name: s.profiles.displayName, joinedAt: s.profiles.createdAt })
    .from(s.profiles)
    .where(and(eq(s.profiles.roleKey, "teacher"), eq(s.profiles.status, "active")));
  if (!people.length) return [];
  const ids = people.map((p) => p.id);
  const [classes, students, days, cards] = await Promise.all([
    db
      .select({ id: s.classrooms.ownerTeacherId, n: sql<number>`count(*)` })
      .from(s.classrooms)
      .where(and(isNull(s.classrooms.archivedAt), inArray(s.classrooms.ownerTeacherId, ids)))
      .groupBy(s.classrooms.ownerTeacherId),
    db
      .select({ id: s.classrooms.ownerTeacherId, n: countDistinct(s.classroomMembers.studentId) })
      .from(s.classroomMembers)
      .innerJoin(s.classrooms, eq(s.classrooms.id, s.classroomMembers.classroomId))
      .where(and(isNull(s.classrooms.archivedAt), inArray(s.classrooms.ownerTeacherId, ids)))
      .groupBy(s.classrooms.ownerTeacherId),
    db.select().from(s.teacherDays).where(inArray(s.teacherDays.profileId, ids)),
    db.select().from(s.teacherCards).where(inArray(s.teacherCards.profileId, ids)),
  ]);
  const since30 = daysAgo(30);
  return people.map((p) => {
    const mine = days.filter((d) => d.profileId === p.id);
    const uses: Record<string, number> = {};
    let uses30 = 0;
    for (const d of mine)
      for (const [k, n] of Object.entries(d.uses)) {
        uses[k] = (uses[k] ?? 0) + n;
        if (d.day >= since30) uses30 += n;
      }
    const card = cards.find((c) => c.profileId === p.id);
    return {
      id: p.id,
      name: p.name,
      joinedAt: p.joinedAt.toISOString(),
      classes: Number(classes.find((c) => c.id === p.id)?.n ?? 0),
      students: Number(students.find((c) => c.id === p.id)?.n ?? 0),
      seconds: mine.reduce((n, d) => n + d.seconds, 0),
      seconds30: mine.filter((d) => d.day >= since30).reduce((n, d) => n + d.seconds, 0),
      lastActive: mine.reduce<string | null>((last, d) => (!last || d.day > last ? d.day : last), null),
      uses,
      uses30,
      card: card
        ? {
            platforms: card.platforms as TeacherCardInput["platforms"],
            ages: card.ages as TeacherCardInput["ages"],
            studentsLanguage: card.studentsLanguage,
            contact: card.contact,
            heardFrom: card.heardFrom as TeacherCardInput["heardFrom"],
          }
        : null,
    };
  });
}

/* ---------- the teacher's own card ---------- */

export async function getCard(db: Db, profileId: string): Promise<TeacherCardInput> {
  const [c] = await db.select().from(s.teacherCards).where(eq(s.teacherCards.profileId, profileId));
  if (!c) return EMPTY_CARD;
  return {
    platforms: c.platforms as TeacherCardInput["platforms"],
    ages: c.ages as TeacherCardInput["ages"],
    studentsLanguage: c.studentsLanguage,
    contact: c.contact,
    heardFrom: c.heardFrom as TeacherCardInput["heardFrom"],
  };
}

export async function setCard(db: Db, profileId: string, card: TeacherCardInput) {
  await db
    .insert(s.teacherCards)
    .values({ profileId, ...card })
    .onConflictDoUpdate({ target: s.teacherCards.profileId, set: card });
}

/* ---------- tool usage ---------- */

export type ToolUsage = {
  tool: string;
  /** Teachers who used it in the period; null when fewer than MIN_GROUP (so no one can be picked out). */
  teachers: number | null;
  teacherUses: number;
  learnerUses: number;
  lastUsed: string | null;
  /** Used by few teachers and few learners in the period: a candidate for removal. */
  rare: boolean;
};

export type UsageSummary = { days: number; activeTeachers: number; tools: ToolUsage[] };

/** Learner uses under this many in the period also count as few. */
const RARE_LEARNER_USES = 20;

/** How much each tool was used in the last `days` days, by teachers (as a group) and by learners. */
export async function usageSummary(db: Db, days = 60): Promise<UsageSummary> {
  const since = daysAgo(days);
  const [teacherRows, learnerRows, games] = await Promise.all([
    db
      .select({ profileId: s.teacherDays.profileId, day: s.teacherDays.day, uses: s.teacherDays.uses })
      .from(s.teacherDays)
      .innerJoin(s.profiles, eq(s.profiles.id, s.teacherDays.profileId))
      .where(and(gte(s.teacherDays.day, since), eq(s.profiles.roleKey, "teacher"))),
    db.select().from(s.toolDays).where(gte(s.toolDays.day, since)),
    db.select({ key: s.games.key }).from(s.games).where(eq(s.games.enabled, true)),
  ]);
  const keys = new Set<string>([...TOOLS, ...games.map((g) => `game.${g.key}`)]);
  for (const r of teacherRows) for (const k of Object.keys(r.uses)) if (isGame(k)) keys.add(k);
  for (const r of learnerRows) if (isGame(r.tool)) keys.add(r.tool);
  const active = new Set(teacherRows.map((r) => r.profileId)).size;
  const tools = [...keys].map((tool) => {
    const who = new Set<string>();
    let teacherUses = 0;
    let learnerUses = 0;
    let lastUsed: string | null = null;
    for (const r of teacherRows) {
      const n = r.uses[tool] ?? 0;
      if (!n) continue;
      who.add(r.profileId);
      teacherUses += n;
      if (!lastUsed || r.day > lastUsed) lastUsed = r.day;
    }
    for (const r of learnerRows)
      if (r.tool === tool && r.uses) {
        learnerUses += r.uses;
        if (!lastUsed || r.day > lastUsed) lastUsed = r.day;
      }
    const share = active ? who.size / active : 0;
    return {
      tool,
      teachers: who.size >= MIN_GROUP ? who.size : who.size ? null : 0,
      teacherUses,
      learnerUses,
      lastUsed,
      // A tour finished or skipped is a measure of the tours, not a tool that could go.
      rare: !tool.startsWith("tour.") && share < RARE_SHARE && learnerUses < RARE_LEARNER_USES,
    };
  });
  // Least used first: the ones to think about are at the top.
  tools.sort((a, b) => a.teacherUses + a.learnerUses - (b.teacherUses + b.learnerUses));
  return { days, activeTeachers: active, tools };
}

/* ---------- messages to teachers ---------- */

export type NoticeRow = NoticeInput & { id: string; sentAt: string; sent: number; seen: number; clicked: number };

export async function listNotices(db: Db): Promise<NoticeRow[]> {
  const rows = await db
    .select({
      n: s.teacherNotices,
      sent: sql<number>`count(${s.teacherNoticeDeliveries.profileId})`,
      seen: sql<number>`count(${s.teacherNoticeDeliveries.seenAt})`,
      clicked: sql<number>`count(${s.teacherNoticeDeliveries.clickedAt})`,
    })
    .from(s.teacherNotices)
    .leftJoin(s.teacherNoticeDeliveries, eq(s.teacherNoticeDeliveries.noticeId, s.teacherNotices.id))
    .groupBy(s.teacherNotices.id)
    .orderBy(desc(s.teacherNotices.createdAt));
  return rows.map(({ n, sent, seen, clicked }) => ({
    id: n.id,
    bodyAr: n.bodyAr,
    bodyEn: n.bodyEn,
    buttonAr: n.buttonAr ?? "",
    buttonEn: n.buttonEn ?? "",
    buttonUrl: n.buttonUrl ?? "",
    display: n.display,
    ...readConditions(n.conditions),
    sentAt: n.createdAt.toISOString(),
    sent: Number(sent),
    seen: Number(seen),
    clicked: Number(clicked),
  }));
}

/** Sends a message to the teachers it names, or else to those who meet its conditions now; returns how many got it. */
export async function publishNotice(db: Db, authorId: string, input: NoticeInput): Promise<number> {
  const to = recipients(await teacherFacts(db), input).map((f) => f.id);
  if (!to.length) return 0;
  await db.transaction(async (tx) => {
    const [n] = await tx
      .insert(s.teacherNotices)
      .values({
        bodyAr: input.bodyAr,
        bodyEn: input.bodyEn,
        buttonAr: input.buttonAr || null,
        buttonEn: input.buttonEn || null,
        buttonUrl: input.buttonUrl || null,
        display: input.display,
        conditions: storedConditions(input),
        authorId,
      })
      .returning({ id: s.teacherNotices.id });
    await tx.insert(s.teacherNoticeDeliveries).values(to.map((profileId) => ({ noticeId: n.id, profileId })));
  });
  return to.length;
}

export async function deleteNotice(db: Db, id: string) {
  const out = await db
    .delete(s.teacherNotices)
    .where(eq(s.teacherNotices.id, id))
    .returning({ id: s.teacherNotices.id });
  return out.length > 0;
}

/** A teacher's messages, newest first, in their language. */
export async function myNotices(db: Db, profileId: string, locale: string): Promise<TeacherNotice[]> {
  const rows = await db
    .select({ n: s.teacherNotices, d: s.teacherNoticeDeliveries })
    .from(s.teacherNoticeDeliveries)
    .innerJoin(s.teacherNotices, eq(s.teacherNotices.id, s.teacherNoticeDeliveries.noticeId))
    .where(eq(s.teacherNoticeDeliveries.profileId, profileId))
    .orderBy(desc(s.teacherNotices.createdAt));
  return rows.map(({ n, d }) => ({
    id: n.id,
    ...inLocale(n, locale),
    display: n.display,
    sentAt: n.createdAt.toISOString(),
    seen: d.seenAt != null,
    closed: d.closedAt != null,
  }));
}

/** The teacher saw a message, pressed its button, or closed it (a banner leaves; a window stays in the inbox). */
export async function markNotice(db: Db, profileId: string, id: string, action: "seen" | "click" | "close") {
  const now = new Date();
  const set =
    action === "click"
      ? { clickedAt: now, seenAt: sql`coalesce(${s.teacherNoticeDeliveries.seenAt}, now())` }
      : action === "close"
        ? { closedAt: now, seenAt: sql`coalesce(${s.teacherNoticeDeliveries.seenAt}, now())` }
        : { seenAt: sql`coalesce(${s.teacherNoticeDeliveries.seenAt}, now())` };
  const out = await db
    .update(s.teacherNoticeDeliveries)
    .set(set)
    .where(and(eq(s.teacherNoticeDeliveries.noticeId, id), eq(s.teacherNoticeDeliveries.profileId, profileId)))
    .returning({ id: s.teacherNoticeDeliveries.noticeId });
  return out.length > 0;
}
