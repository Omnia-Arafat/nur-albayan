import { initialOf } from "@/lib/initial";
import "server-only";

import { and, asc, eq, gte, inArray, isNotNull, sql, sum } from "drizzle-orm";

import { cleanBest, mergeBest } from "@/modules/games/rewards";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";

import {
  dayKey,
  type Draft,
  draftEntry,
  learnerSettings,
  type LocalProfile,
  localProfile,
  mergeDrafts,
  streakOf,
} from "./local";
import { sessionLog } from "./server";

/** The account's half-read challenges, keeping only well-formed ones (the column is free JSON). */
function cleanDrafts(raw: unknown): Record<string, Draft> {
  if (!raw || typeof raw !== "object") return {};
  return Object.fromEntries(
    Object.entries(raw).flatMap(([page, d]) => {
      const ok = draftEntry.safeParse(d);
      return ok.success ? [[page, ok.data]] : [];
    }),
  );
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The student row that belongs to an account, created on first use from the device profile's name. */
export async function studentForAccount(db: Db, profileId: string, fallbackName: string) {
  const [found] = await db.select().from(s.students).where(eq(s.students.profileId, profileId));
  if (found) return found;
  const [made] = await db
    .insert(s.students)
    .values({ profileId, displayName: fallbackName, useFirstLetter: true })
    .returning();
  return made;
}

/**
 * Copy a device profile's progress into the signed-in account. Merging only ever keeps the better value
 * (stars, best score, counts), so uploading the same device twice, or two devices, loses nothing.
 */
export async function claimDeviceProgress(
  db: Db,
  owner: { profileId: string } | { studentId: string },
  device: LocalProfile,
  today = new Date(),
) {
  const student =
    "studentId" in owner
      ? (await db.select().from(s.students).where(eq(s.students.id, owner.studentId)))[0]
      : await studentForAccount(db, owner.profileId, device.name);
  if (!student) throw new Error("No such student");
  return db.transaction(async (tx) => {
    if (!student.deviceProfileId) {
      const [taken] = await tx
        .select({ id: s.students.id })
        .from(s.students)
        .where(eq(s.students.deviceProfileId, device.id));
      if (!taken)
        await tx
          .update(s.students)
          .set({ deviceProfileId: device.id, claimedAt: today })
          .where(eq(s.students.id, student.id));
    }

    const pages = Object.keys(device.records).map(Number).filter(Number.isInteger);
    const lessons = pages.length
      ? await tx
          .select({ id: s.lessons.id, page: s.lessons.bookPage })
          .from(s.lessons)
          .where(inArray(s.lessons.bookPage, pages))
      : [];
    let records = 0;
    for (const l of lessons) {
      const r = device.records[String(l.page)];
      if (!r) continue;
      await tx
        .insert(s.lessonRecords)
        .values({ studentId: student.id, lessonId: l.id, ...r, lastStudiedAt: today })
        .onConflictDoUpdate({
          target: [s.lessonRecords.studentId, s.lessonRecords.lessonId],
          set: {
            bestScore: sql`greatest(${s.lessonRecords.bestScore}, excluded.best_score)`,
            cumulativeScore: sql`greatest(${s.lessonRecords.cumulativeScore}, excluded.cumulative_score)`,
            stars: sql`greatest(${s.lessonRecords.stars}, excluded.stars)`,
            completedCount: sql`greatest(${s.lessonRecords.completedCount}, excluded.completed_count)`,
          },
        });
      records++;
    }

    // Ids come from the device, so skip any that are not item ids rather than failing the whole upload.
    const mistakes = Object.values(device.mistakes).filter((m) => uuid.test(m.itemId));
    const known = mistakes.length
      ? await tx
          .select({ id: s.items.id, lessonId: s.lessonSections.lessonId })
          .from(s.items)
          .innerJoin(s.lessonSections, eq(s.lessonSections.id, s.items.sectionId))
          .where(
            inArray(
              s.items.id,
              mistakes.map((m) => m.itemId),
            ),
          )
      : [];
    const lessonOf = new Map(known.map((k) => [k.id, k.lessonId]));
    let words = 0;
    for (const m of mistakes) {
      const lessonId = lessonOf.get(m.itemId);
      if (!lessonId) continue;
      await tx
        .insert(s.mistakeBank)
        .values({
          studentId: student.id,
          itemId: m.itemId,
          lessonId,
          missCount: m.missCount,
          correctStreak: m.correctStreak,
          lastMissedAt: new Date(m.updatedAt),
          masteredAt: m.mastered ? new Date(m.updatedAt) : null,
          removedAt: m.removed ? new Date(m.updatedAt) : null,
        })
        .onConflictDoUpdate({
          target: [s.mistakeBank.studentId, s.mistakeBank.itemId],
          set: {
            missCount: sql`greatest(${s.mistakeBank.missCount}, excluded.miss_count)`,
            masteredAt: sql`coalesce(${s.mistakeBank.masteredAt}, excluded.mastered_at)`,
            removedAt: sql`coalesce(${s.mistakeBank.removedAt}, excluded.removed_at)`,
          },
        });
      words++;
    }

    if (device.badges.length) {
      const exist = await tx.select({ key: s.badges.key }).from(s.badges).where(inArray(s.badges.key, device.badges));
      if (exist.length)
        await tx
          .insert(s.studentBadges)
          .values(exist.map((b) => ({ studentId: student.id, badgeKey: b.key })))
          .onConflictDoNothing();
    }

    // Game points live in the ledger under one row per device, replaced on each upload. A device that
    // synced already carries the other devices' points in its total, so its row holds only the rest.
    if (device.gamePoints > 0) {
      const ref = `device:${device.id}:games`;
      await tx.delete(s.xpLedger).where(and(eq(s.xpLedger.studentId, student.id), eq(s.xpLedger.refId, ref)));
      const [others] = await tx
        .select({ n: sum(s.xpLedger.amount) })
        .from(s.xpLedger)
        .where(and(eq(s.xpLedger.studentId, student.id), eq(s.xpLedger.source, "game")));
      const amount = device.link ? device.gamePoints - Number(others?.n ?? 0) : device.gamePoints;
      if (amount > 0) await tx.insert(s.xpLedger).values({ studentId: student.id, source: "game", amount, refId: ref });
    }

    // Effort by day (time, words and pages finished): the larger of each count, so a repeated upload adds nothing.
    const effort = [...new Set([...Object.keys(device.effort), ...Object.keys(device.pagesByDay)])]
      .filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day))
      .map((day) => ({
        studentId: student.id,
        day,
        seconds: Math.max(0, Math.round(device.effort[day]?.seconds ?? 0)),
        words: Math.max(0, Math.round(device.effort[day]?.words ?? 0)),
        pages: Math.max(0, Math.round(device.pagesByDay[day] ?? 0)),
      }))
      .filter((e) => e.seconds > 0 || e.words > 0 || e.pages > 0);
    if (effort.length)
      await tx
        .insert(s.effortDays)
        .values(effort)
        .onConflictDoUpdate({
          target: [s.effortDays.studentId, s.effortDays.day],
          set: {
            seconds: sql`greatest(${s.effortDays.seconds}, excluded.seconds)`,
            words: sql`greatest(${s.effortDays.words}, excluded.words)`,
            pages: sql`greatest(${s.effortDays.pages}, excluded.pages)`,
          },
        });

    // The album: words read right, kept with the first day each went in. Ids come from the device, so only
    // item ids that exist go in.
    const albumIds = Object.keys(device.album).filter((id) => uuid.test(id));
    for (let i = 0; i < albumIds.length; i += 500) {
      const chunk = albumIds.slice(i, i + 500);
      const exist = await tx.select({ id: s.items.id }).from(s.items).where(inArray(s.items.id, chunk));
      const rows = exist
        .map((e) => ({ id: e.id, at: device.album[e.id].at }))
        .filter((w) => /^\d{4}-\d{2}-\d{2}$/.test(w.at))
        .map((w) => ({ studentId: student.id, itemId: w.id, addedOn: w.at }));
      if (rows.length)
        await tx
          .insert(s.albumWords)
          .values(rows)
          .onConflictDoUpdate({
            target: [s.albumWords.studentId, s.albumWords.itemId],
            set: { addedOn: sql`least(${s.albumWords.addedOn}, excluded.added_on)` },
          });
    }

    const current = streakOf(device, today);
    const last = [...device.days].sort().at(-1) ?? null;
    if (last) {
      const [st] = await tx.select().from(s.streaks).where(eq(s.streaks.studentId, student.id));
      const values = {
        current: st && st.lastActiveDay && st.lastActiveDay >= last ? st.current : current,
        longest: Math.max(st?.longest ?? 0, current),
        lastActiveDay: st?.lastActiveDay && st.lastActiveDay > last ? st.lastActiveDay : last,
      };
      if (st) await tx.update(s.streaks).set(values).where(eq(s.streaks.studentId, student.id));
      else await tx.insert(s.streaks).values({ studentId: student.id, ...values });
    }

    // The learner's own choices. Settings, picture and colour follow the side changed last; the name stays the
    // account's. The placement test keeps its latest run, the ladder its highest climb.
    const [now] = await tx
      .select({
        prefsAt: s.students.prefsChangedAt,
        placement: s.students.placement,
        gameBest: s.students.gameBest,
        drafts: s.students.drafts,
      })
      .from(s.students)
      .where(eq(s.students.id, student.id));
    const changed: Partial<typeof s.students.$inferInsert> = {};
    const at = device.prefsAt ? new Date(device.prefsAt) : null;
    if (at && !Number.isNaN(at.getTime()) && (!now?.prefsAt || at > now.prefsAt)) {
      const [avatar] = await tx
        .select({ id: s.avatars.id })
        .from(s.avatars)
        .where(and(eq(s.avatars.kind, device.avatar.kind), eq(s.avatars.value, device.avatar.value)));
      const [colour] = await tx
        .select({ id: s.avatarColors.id })
        .from(s.avatarColors)
        .where(eq(s.avatarColors.tokenKey, device.colorTokenKey));
      Object.assign(changed, {
        settings: learnerSettings(device.settings),
        prefsChangedAt: at,
        avatarId: avatar?.id ?? null,
        avatarColorId: colour?.id ?? null,
        useFirstLetter: device.avatar.kind === "letter" && !avatar,
      });
    }
    if (device.placement && (!now?.placement || device.placement.at > now.placement.at))
      changed.placement = device.placement;
    // Treasure and fishing: each game and page keeps the higher of the two best scores.
    const had = cleanBest(now?.gameBest);
    const best = mergeBest(had, cleanBest(device.gameBest));
    if (Object.entries(best).some(([k, v]) => had[k] !== v)) changed.gameBest = best;
    // Half-read challenges: the newer copy of each page, so the learner goes on from any device.
    const heldDrafts = cleanDrafts(now?.drafts);
    const drafts = mergeDrafts(heldDrafts, device.drafts, today);
    if (JSON.stringify(drafts) !== JSON.stringify(heldDrafts)) changed.drafts = drafts;
    if (Object.keys(changed).length) await tx.update(s.students).set(changed).where(eq(s.students.id, student.id));
    if (device.peaks > 0)
      await tx
        .update(s.students)
        .set({ ladderPeaks: sql`greatest(${s.students.ladderPeaks}, ${device.peaks})` })
        .where(eq(s.students.id, student.id));

    return { studentId: student.id, records, words, badges: device.badges.length, day: dayKey(today) };
  });
}

/**
 * The account's progress in the device's shape, so a device can bring it in (mergeRemote): pages by
 * book page, banked words with their letters, badges, reading days and game points.
 */
export async function progressSnapshot(db: Db, studentId: string, today = new Date()): Promise<LocalProfile | null> {
  const [st] = await db.select().from(s.students).where(eq(s.students.id, studentId));
  if (!st) return null;
  const [[avatar], [colour]] = await Promise.all([
    st.avatarId ? db.select().from(s.avatars).where(eq(s.avatars.id, st.avatarId)) : [],
    st.avatarColorId ? db.select().from(s.avatarColors).where(eq(s.avatarColors.id, st.avatarColorId)) : [],
  ]);
  const [records, words, badges, [games], [streak], readDays, effort, album, log] = await Promise.all([
    db
      .select({ r: s.lessonRecords, page: s.lessons.bookPage })
      .from(s.lessonRecords)
      .innerJoin(s.lessons, eq(s.lessons.id, s.lessonRecords.lessonId))
      .where(eq(s.lessonRecords.studentId, studentId)),
    db
      .select({ m: s.mistakeBank, page: s.lessons.bookPage, script: s.items.script })
      .from(s.mistakeBank)
      .innerJoin(s.lessons, eq(s.lessons.id, s.mistakeBank.lessonId))
      .innerJoin(s.items, eq(s.items.id, s.mistakeBank.itemId))
      .where(eq(s.mistakeBank.studentId, studentId)),
    db.select({ key: s.studentBadges.badgeKey }).from(s.studentBadges).where(eq(s.studentBadges.studentId, studentId)),
    db
      .select({ n: sum(s.xpLedger.amount) })
      .from(s.xpLedger)
      .where(and(eq(s.xpLedger.studentId, studentId), eq(s.xpLedger.source, "game"))),
    db.select().from(s.streaks).where(eq(s.streaks.studentId, studentId)),
    db
      .selectDistinct({ day: sql<string>`to_char(${s.sessions.finishedAt}, 'YYYY-MM-DD')` })
      .from(s.sessions)
      .where(
        and(
          eq(s.sessions.studentId, studentId),
          isNotNull(s.sessions.finishedAt),
          gte(s.sessions.finishedAt, new Date(today.getTime() - 400 * 86_400_000)),
        ),
      ),
    db.select().from(s.effortDays).where(eq(s.effortDays.studentId, studentId)),
    db
      .select({ itemId: s.albumWords.itemId, at: s.albumWords.addedOn, page: s.lessons.bookPage })
      .from(s.albumWords)
      .innerJoin(s.items, eq(s.items.id, s.albumWords.itemId))
      .innerJoin(s.lessonSections, eq(s.lessonSections.id, s.items.sectionId))
      .innerJoin(s.lessons, eq(s.lessons.id, s.lessonSections.lessonId))
      .where(eq(s.albumWords.studentId, studentId)),
    sessionLog(db, studentId),
  ]);
  const segs = words.length
    ? await db
        .select()
        .from(s.itemSegments)
        .where(
          inArray(
            s.itemSegments.itemId,
            words.map((w) => w.m.itemId),
          ),
        )
        .orderBy(asc(s.itemSegments.position))
    : [];
  // Days a device uploaded are kept only as the streak: count back from its last day.
  const days = new Set(readDays.map((d) => d.day));
  if (streak?.lastActiveDay)
    for (let i = 0; i < streak.current; i++) {
      const d = new Date(`${streak.lastActiveDay}T12:00:00`);
      d.setDate(d.getDate() - i);
      days.add(dayKey(d));
    }
  return localProfile.parse({
    id: st.deviceProfileId ?? st.id,
    name: st.displayName,
    avatar:
      avatar?.value && avatar.kind !== "asset" && !st.useFirstLetter
        ? { kind: avatar.kind, value: avatar.value }
        : { kind: "letter", value: initialOf(st.displayName) },
    colorTokenKey: colour?.tokenKey ?? "color.blue",
    settings: st.settings,
    prefsAt: st.prefsChangedAt?.toISOString(),
    placement: st.placement ?? undefined,
    peaks: st.ladderPeaks,
    gameBest: cleanBest(st.gameBest),
    drafts: cleanDrafts(st.drafts),
    pagesByDay: Object.fromEntries(effort.filter((e) => e.pages > 0).map((e) => [e.day, e.pages])),
    createdAt: st.createdAt.toISOString(),
    records: Object.fromEntries(
      records.map(({ r, page }) => [
        String(page),
        {
          bestScore: r.bestScore,
          latestScore: r.latestScore,
          cumulativeScore: r.cumulativeScore,
          stars: r.stars,
          completedCount: r.completedCount,
        },
      ]),
    ),
    mistakes: Object.fromEntries(
      words.map(({ m, page, script }) => [
        m.itemId,
        {
          itemId: m.itemId,
          bookPage: page,
          segments: segs
            .filter((g) => g.itemId === m.itemId)
            .map((g) => ({ text: g.text, role: g.roleKey, cellBreakAfter: g.cellBreakAfter || undefined })),
          script,
          missCount: m.missCount,
          correctStreak: m.correctStreak,
          mastered: m.masteredAt !== null,
          removed: m.removedAt !== null || undefined,
          updatedAt: (m.masteredAt ?? m.lastMissedAt ?? st.createdAt).toISOString(),
        },
      ]),
    ),
    badges: badges.map((b) => b.key),
    days: [...days].sort(),
    gamePoints: Number(games?.n ?? 0),
    effort: Object.fromEntries(effort.map((e) => [e.day, { seconds: e.seconds, words: e.words }])),
    album: Object.fromEntries(album.map((w) => [w.itemId, { page: w.page, at: w.at }])),
    log,
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The readers a teacher's or an admin's account keeps from its devices, each as a device profile to bring in. */
export async function keptReaders(db: Db, profileId: string, today = new Date()) {
  const rows = await db.select({ id: s.students.id }).from(s.students).where(eq(s.students.keptByProfileId, profileId));
  const out: { studentId: string; profile: LocalProfile }[] = [];
  for (const r of rows) {
    const profile = await progressSnapshot(db, r.id, today);
    if (profile) out.push({ studentId: r.id, profile });
  }
  return out;
}

/**
 * Keeps one reader from a teacher's or an admin's device in that account (safe to repeat): the reader is found by its
 * device id, and made the first time. Null when that device id is already another account's or a class student's.
 */
export async function keepReader(db: Db, profileId: string, device: LocalProfile, today = new Date()) {
  const [byDevice] = await db.select().from(s.students).where(eq(s.students.deviceProfileId, device.id));
  // A reader the teacher added on the dashboard has no device id yet: its device profile carries the student's own id
  // (and, once saved, its link). Found that way, it is the same reader, not a second one with the same name.
  // The link names the student surely; the profile's own id only when there is no link.
  const ids = [device.link?.studentId, device.id].filter((x): x is string => !!x && UUID.test(x));
  let byId: typeof byDevice | undefined;
  for (const id of byDevice ? [] : ids) {
    [byId] = await db
      .select()
      .from(s.students)
      .where(and(eq(s.students.id, id), eq(s.students.keptByProfileId, profileId)));
    if (byId) break;
  }
  const found = byDevice ?? byId;
  if (found && found.keptByProfileId !== profileId) return null;
  // The account's own reader: the name is the one the teacher gives it on their device.
  if (found && found.displayName !== device.name)
    await db.update(s.students).set({ displayName: device.name }).where(eq(s.students.id, found.id));
  const student =
    found ??
    (
      await db
        .insert(s.students)
        .values({
          displayName: device.name,
          useFirstLetter: true,
          keptByProfileId: profileId,
          deviceProfileId: device.id,
          claimedAt: today,
        })
        .returning()
    )[0];
  return claimDeviceProgress(db, { studentId: student.id }, device, today);
}
