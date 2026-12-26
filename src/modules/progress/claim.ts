import { initialOf } from "@/lib/initial";
import "server-only";

import { and, asc, eq, gte, inArray, isNotNull, sql, sum } from "drizzle-orm";

import { cleanBest, mergeBest } from "@/modules/games/rewards";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";

import {
  dayKey,
  DONE_KEPT_DAYS,
  type Draft,
  draftEntry,
  learnerSettings,
  type LocalProfile,
  localProfile,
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
  const [found] = await db.select(claimCols).from(s.students).where(eq(s.students.profileId, profileId));
  if (found) return found;
  const [made] = await db
    .insert(s.students)
    .values({ profileId, displayName: fallbackName, useFirstLetter: true })
    .returning(claimCols);
  return made;
}

/** The only columns of a student that an upload needs: each byte read is egress on Supabase's free plan. */
const claimCols = { id: s.students.id, deviceProfileId: s.students.deviceProfileId };

/**
 * mergeDrafts inside the database: for each page the newer copy wins (the held one on a tie), a finished one (empty
 * deck) is let go DONE_KEPT_DAYS after it was finished, and a held copy that is not a draft is dropped, as cleanDrafts
 * does. The row is written only when the result differs; nothing is read back.
 */
async function mergeDraftsIn(db: Pick<Db, "execute">, studentId: string, device: Record<string, Draft>, now: Date) {
  const edge = new Date(now.getTime() - DONE_KEPT_DAYS * 86_400_000).toISOString();
  await db.execute(sql`
    with h as (
      select d.key, d.value from students st, jsonb_each(st.drafts) d
      where st.id = ${studentId}::uuid and jsonb_typeof(st.drafts) = 'object'
        and jsonb_typeof(d.value) = 'object' and jsonb_typeof(d.value->'deck') = 'array'
        and jsonb_typeof(d.value->'at') = 'string'),
    e as (
      select coalesce(n.key, h.key) as k,
        case when h.value is null then n.value
             when n.value is null then h.value
             when (n.value->>'at') collate "C" > (h.value->>'at') collate "C" then n.value
             else h.value end as v
      from h full join jsonb_each(${JSON.stringify(device)}::jsonb) n on n.key = h.key),
    m as (
      select coalesce(jsonb_object_agg(k, v) filter (
        where jsonb_array_length(v->'deck') > 0 or (v->>'at') collate "C" > ${edge}), '{}'::jsonb) as j
      from e)
    update students set drafts = m.j from m
    where students.id = ${studentId}::uuid and students.drafts is distinct from m.j`);
}

/** The rows a statement ending in `returning 1` gave back, on Postgres and on PGlite alike. */
const countOf = (res: unknown) => (res as { rows?: unknown[] }).rows?.length ?? 0;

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
      ? (await db.select(claimCols).from(s.students).where(eq(s.students.id, owner.studentId)))[0]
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

    // Records, words, badges and the album each go in with one statement, joined to the book's tables inside the
    // database: nothing comes back but a count, so an upload sends almost nothing out of the database.
    const pageRecords = Object.entries(device.records)
      .filter(([page]) => /^\d+$/.test(page) && String(Number(page)) === page)
      .map(([page, r]) => ({ page: Number(page), ...r }));
    const records = pageRecords.length
      ? countOf(
          await tx.execute(sql`
            insert into lesson_records
              (student_id, lesson_id, best_score, latest_score, cumulative_score, stars, completed_count,
               last_studied_at)
            select ${student.id}::uuid, l.id, v."bestScore", v."latestScore", v."cumulativeScore", v.stars,
              v."completedCount", ${today.toISOString()}::timestamptz
            from jsonb_to_recordset(${JSON.stringify(pageRecords)}::jsonb) as v(
              page int, "bestScore" int, "latestScore" int, "cumulativeScore" int, stars int, "completedCount" int)
            join lessons l on l.book_page = v.page
            on conflict (student_id, lesson_id) do update set
              best_score = greatest(lesson_records.best_score, excluded.best_score),
              cumulative_score = greatest(lesson_records.cumulative_score, excluded.cumulative_score),
              stars = greatest(lesson_records.stars, excluded.stars),
              completed_count = greatest(lesson_records.completed_count, excluded.completed_count)
            returning 1`),
        )
      : 0;

    // Ids come from the device, so any that are not item ids are skipped rather than failing the whole upload.
    const mistakes = [
      ...new Map(
        Object.values(device.mistakes)
          .filter((m) => uuid.test(m.itemId))
          .map((m) => {
            const at = new Date(m.updatedAt);
            const row = {
              id: m.itemId,
              miss: m.missCount,
              streak: m.correctStreak,
              at: (Number.isNaN(at.getTime()) ? today : at).toISOString(),
              mastered: m.mastered,
              removed: Boolean(m.removed),
            };
            return [m.itemId.toLowerCase(), row] as const;
          }),
      ).values(),
    ];
    const words = mistakes.length
      ? countOf(
          await tx.execute(sql`
            insert into mistake_bank
              (student_id, item_id, lesson_id, miss_count, correct_streak, last_missed_at, mastered_at, removed_at)
            select ${student.id}::uuid, i.id, ls.lesson_id, v.miss, v.streak, v.at,
              case when v.mastered then v.at end, case when v.removed then v.at end
            from jsonb_to_recordset(${JSON.stringify(mistakes)}::jsonb) as v(
              id uuid, miss int, streak int, at timestamptz, mastered boolean, removed boolean)
            join items i on i.id = v.id
            join lesson_sections ls on ls.id = i.section_id
            on conflict (student_id, item_id) do update set
              miss_count = greatest(mistake_bank.miss_count, excluded.miss_count),
              mastered_at = coalesce(mistake_bank.mastered_at, excluded.mastered_at),
              removed_at = coalesce(mistake_bank.removed_at, excluded.removed_at)
            returning 1`),
        )
      : 0;

    if (device.badges.length)
      await tx.execute(sql`
        insert into student_badges (student_id, badge_key)
        select ${student.id}::uuid, b.key from badges b
        where b.key in (select jsonb_array_elements_text(${JSON.stringify(device.badges)}::jsonb))
        on conflict do nothing`);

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

    // The album: words read right, kept with the first day each went in. Ids come from the device, so only item
    // ids that exist go in; a row is rewritten only when the device knows an earlier day.
    const album = Object.entries(device.album)
      .filter(([id, w]) => uuid.test(id) && /^\d{4}-\d{2}-\d{2}$/.test(w.at))
      .map(([id, w]) => ({ id, at: w.at }));
    for (let i = 0; i < album.length; i += 1000)
      await tx.execute(sql`
        insert into album_words (student_id, item_id, added_on)
        select ${student.id}::uuid, i.id, v.at
        from jsonb_to_recordset(${JSON.stringify(album.slice(i, i + 1000))}::jsonb) as v(id uuid, at date)
        join items i on i.id = v.id
        on conflict (student_id, item_id) do update set added_on = excluded.added_on
        where excluded.added_on < album_words.added_on`);

    const current = streakOf(device, today);
    const last = [...device.days].sort().at(-1) ?? null;
    if (last) {
      const [st] = await tx
        .select({ current: s.streaks.current, longest: s.streaks.longest, lastActiveDay: s.streaks.lastActiveDay })
        .from(s.streaks)
        .where(eq(s.streaks.studentId, student.id));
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
    if (Object.keys(changed).length) await tx.update(s.students).set(changed).where(eq(s.students.id, student.id));
    // Half-read challenges: the newer copy of each page, so the learner goes on from any device. The column holds
    // every half-read deck with its reads (tens of kilobytes), so it is merged inside the database, as mergeDrafts
    // does, and never read here.
    if (Object.keys(device.drafts).length) await mergeDraftsIn(tx, student.id, device.drafts, today);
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
  // Only the columns the device's shape needs, picture and colour joined in: each byte read is egress.
  const [st] = await db
    .select({
      id: s.students.id,
      deviceProfileId: s.students.deviceProfileId,
      displayName: s.students.displayName,
      useFirstLetter: s.students.useFirstLetter,
      settings: s.students.settings,
      prefsChangedAt: s.students.prefsChangedAt,
      placement: s.students.placement,
      ladderPeaks: s.students.ladderPeaks,
      gameBest: s.students.gameBest,
      drafts: s.students.drafts,
      createdAt: s.students.createdAt,
      avatarKind: s.avatars.kind,
      avatarValue: s.avatars.value,
      colour: s.avatarColors.tokenKey,
    })
    .from(s.students)
    .leftJoin(s.avatars, eq(s.avatars.id, s.students.avatarId))
    .leftJoin(s.avatarColors, eq(s.avatarColors.id, s.students.avatarColorId))
    .where(eq(s.students.id, studentId));
  if (!st) return null;
  const [records, words, badges, [games], [streak], readDays, effort, album, log] = await Promise.all([
    db
      .select({
        page: s.lessons.bookPage,
        bestScore: s.lessonRecords.bestScore,
        latestScore: s.lessonRecords.latestScore,
        cumulativeScore: s.lessonRecords.cumulativeScore,
        stars: s.lessonRecords.stars,
        completedCount: s.lessonRecords.completedCount,
      })
      .from(s.lessonRecords)
      .innerJoin(s.lessons, eq(s.lessons.id, s.lessonRecords.lessonId))
      .where(eq(s.lessonRecords.studentId, studentId)),
    db
      .select({
        itemId: s.mistakeBank.itemId,
        missCount: s.mistakeBank.missCount,
        correctStreak: s.mistakeBank.correctStreak,
        lastMissedAt: s.mistakeBank.lastMissedAt,
        masteredAt: s.mistakeBank.masteredAt,
        removedAt: s.mistakeBank.removedAt,
        page: s.lessons.bookPage,
        script: s.items.script,
      })
      .from(s.mistakeBank)
      .innerJoin(s.lessons, eq(s.lessons.id, s.mistakeBank.lessonId))
      .innerJoin(s.items, eq(s.items.id, s.mistakeBank.itemId))
      .where(eq(s.mistakeBank.studentId, studentId)),
    db.select({ key: s.studentBadges.badgeKey }).from(s.studentBadges).where(eq(s.studentBadges.studentId, studentId)),
    db
      .select({ n: sum(s.xpLedger.amount) })
      .from(s.xpLedger)
      .where(and(eq(s.xpLedger.studentId, studentId), eq(s.xpLedger.source, "game"))),
    db
      .select({ current: s.streaks.current, lastActiveDay: s.streaks.lastActiveDay })
      .from(s.streaks)
      .where(eq(s.streaks.studentId, studentId)),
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
    db
      .select({
        day: s.effortDays.day,
        seconds: s.effortDays.seconds,
        words: s.effortDays.words,
        pages: s.effortDays.pages,
      })
      .from(s.effortDays)
      .where(eq(s.effortDays.studentId, studentId)),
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
        .select({
          itemId: s.itemSegments.itemId,
          text: s.itemSegments.text,
          roleKey: s.itemSegments.roleKey,
          cellBreakAfter: s.itemSegments.cellBreakAfter,
        })
        .from(s.itemSegments)
        .where(
          inArray(
            s.itemSegments.itemId,
            words.map((w) => w.itemId),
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
      st.avatarKind && st.avatarValue && st.avatarKind !== "asset" && !st.useFirstLetter
        ? { kind: st.avatarKind, value: st.avatarValue }
        : { kind: "letter", value: initialOf(st.displayName) },
    colorTokenKey: st.colour ?? "color.blue",
    settings: st.settings,
    prefsAt: st.prefsChangedAt?.toISOString(),
    placement: st.placement ?? undefined,
    peaks: st.ladderPeaks,
    gameBest: cleanBest(st.gameBest),
    drafts: cleanDrafts(st.drafts),
    pagesByDay: Object.fromEntries(effort.filter((e) => e.pages > 0).map((e) => [e.day, e.pages])),
    createdAt: st.createdAt.toISOString(),
    records: Object.fromEntries(
      records.map(({ page, ...r }) => [String(page), r]),
    ),
    mistakes: Object.fromEntries(
      words.map(({ page, script, ...m }) => [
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
  // Only what finding the reader needs: the row also holds the half-read decks (drafts), the heaviest column.
  const cols = { id: s.students.id, keptByProfileId: s.students.keptByProfileId, displayName: s.students.displayName };
  const [byDevice] = await db.select(cols).from(s.students).where(eq(s.students.deviceProfileId, device.id));
  // A reader the teacher added on the dashboard has no device id yet: its device profile carries the student's own id
  // (and, once saved, its link). Found that way, it is the same reader, not a second one with the same name.
  // The link names the student surely; the profile's own id only when there is no link.
  const ids = [device.link?.studentId, device.id].filter((x): x is string => !!x && UUID.test(x));
  let byId: typeof byDevice | undefined;
  for (const id of byDevice ? [] : ids) {
    [byId] = await db
      .select(cols)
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
        .returning(cols)
    )[0];
  return claimDeviceProgress(db, { studentId: student.id }, device, today);
}
