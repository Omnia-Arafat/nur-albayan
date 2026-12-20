import { initialOf } from "@/lib/initial";
import "server-only";

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

import { and, asc, count, eq, gte, inArray, isNull, sql } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { CLASSES_KEY, SITE_CLASSES_KEY } from "@/modules/settings/shared";

export type StudentRow = {
  id: string;
  name: string;
  avatar: { kind: "letter" | "icon"; value: string };
  colorTokenKey: string;
  username: string | null;
  reachedPage: number | null;
  accuracy: number | null;
  streak: number;
  bankCount: number;
};

export type Overview = {
  classroom: { id: string; name: string; joinCode: string };
  days: number;
  kpis: { accuracy: number | null; lessonsDone: number; bankWords: number; readToday: number };
  students: StudentRow[];
  hardest: {
    itemId: string;
    script: "naskh" | "uthmani";
    segments: { text: string; role: string }[];
    /** The word's nur-albayan-dataset card id, or null. */
    card: string | null;
    students: number;
  }[];
};

/** The classrooms a teacher owns (an admin sees every classroom). */
export async function listClassrooms(db: Db, viewer: { profileId: string; roleKey: string }) {
  const rows = await db
    .select({
      id: s.classrooms.id,
      name: s.classrooms.name,
      joinCode: s.classrooms.joinCode,
      students: count(s.classroomMembers.studentId),
    })
    .from(s.classrooms)
    .leftJoin(s.classroomMembers, eq(s.classroomMembers.classroomId, s.classrooms.id))
    .where(
      viewer.roleKey === "admin"
        ? isNull(s.classrooms.archivedAt)
        : and(eq(s.classrooms.ownerTeacherId, viewer.profileId), isNull(s.classrooms.archivedAt)),
    )
    .groupBy(s.classrooms.id)
    .orderBy(asc(s.classrooms.name));
  return rows;
}

/**
 * A teacher who works without classes has one group: the readers kept in their account, named by the teacher's own
 * profile id (a class id never equals a profile id). Its pages and routes are the classes' own.
 */
export const isOwnGroup = (viewer: { profileId: string }, classroomId: string) => classroomId === viewer.profileId;

/** Whether the site offers classes (the administrator's switch; on unless turned off). */
export async function classesAllowed(db: Db) {
  const [row] = await db
    .select({ value: s.settings.value })
    .from(s.settings)
    .where(and(eq(s.settings.scope, "platform"), isNull(s.settings.scopeId), eq(s.settings.key, SITE_CLASSES_KEY)));
  return row?.value !== false;
}

/**
 * When the site's classes are turned off: each student who is only in a class (not kept in any teacher's account)
 * becomes a reader kept by the teacher of their latest class, so their teacher still sees them and their progress
 * under "My students". They stay members of the class too, for when classes are on again.
 */
export async function keepClassStudents(db: Db) {
  await db.execute(sql`
    update students st set kept_by_profile_id = x.owner, updated_at = now()
    from (
      select distinct on (m.student_id) m.student_id, c.owner_teacher_id as owner
      from classroom_members m join classrooms c on c.id = m.classroom_id
      where c.archived_at is null
      order by m.student_id, m.joined_at desc, c.created_at desc
    ) x
    where st.id = x.student_id and st.kept_by_profile_id is null and st.profile_id is null`);
}

/**
 * When the site's classes are on again: the students moved by keepClassStudents go back to being only in their
 * class. A reader kept by a teacher is never also in a class of theirs otherwise, so these are exactly those moved.
 */
export async function releaseClassStudents(db: Db) {
  await db.execute(sql`
    update students st set kept_by_profile_id = null, updated_at = now()
    where st.kept_by_profile_id is not null and exists (
      select 1 from classroom_members m join classrooms c on c.id = m.classroom_id
      where m.student_id = st.id and c.owner_teacher_id = st.kept_by_profile_id and c.archived_at is null)`);
}

/**
 * Whether a teacher works with classes: never while the site's classes are off; else their own choice, else yes
 * when they already have a class (so nothing they used disappears), else no.
 */
export async function classesOn(db: Db, viewer: { profileId: string }) {
  if (!(await classesAllowed(db))) return false;
  const [row] = await db
    .select({ value: s.settings.value })
    .from(s.settings)
    .where(
      and(eq(s.settings.scope, "teacher"), eq(s.settings.scopeId, viewer.profileId), eq(s.settings.key, CLASSES_KEY)),
    );
  if (row) return row.value === true;
  const [c] = await db
    .select({ id: s.classrooms.id })
    .from(s.classrooms)
    .where(and(eq(s.classrooms.ownerTeacherId, viewer.profileId), isNull(s.classrooms.archivedAt)))
    .limit(1);
  return Boolean(c);
}

/**
 * What a teacher's pages pick from: their classes, or (working without classes) the one group of the readers kept
 * in their account, flagged `own`.
 */
export async function teacherGroups(db: Db, viewer: { profileId: string; roleKey: string }) {
  if (await classesOn(db, viewer)) return (await listClassrooms(db, viewer)).map((c) => ({ ...c, own: false }));
  const [n] = await db.select({ n: count() }).from(s.students).where(eq(s.students.keptByProfileId, viewer.profileId));
  return [{ id: viewer.profileId, name: "", joinCode: "", students: n?.n ?? 0, own: true }];
}

/** Whether this viewer may see and manage the classroom (or it is their own group of readers). */
export async function ownsClassroom(db: Db, viewer: { profileId: string; roleKey: string }, classroomId: string) {
  if (isOwnGroup(viewer, classroomId)) return true;
  const [c] = await db.select().from(s.classrooms).where(eq(s.classrooms.id, classroomId));
  return Boolean(c && (viewer.roleKey === "admin" || c.ownerTeacherId === viewer.profileId));
}

/** Whether a class (not a teacher's own group) is closed to changes because the site's classes are off. */
export async function classClosed(db: Db, viewer: { profileId: string }, classroomId: string) {
  return !isOwnGroup(viewer, classroomId) && !(await classesAllowed(db));
}

/** Whether the id names a class (else it is a teacher's own group of readers). */
const isClass = async (db: Db, classroomId: string) =>
  (await db.select({ id: s.classrooms.id }).from(s.classrooms).where(eq(s.classrooms.id, classroomId))).length > 0;

/** The students of a class, or of a teacher's own group (the readers kept in their account). */
export async function classroomStudents(db: Db, classroomId: string): Promise<StudentRow[]> {
  const rows = (await isClass(db, classroomId))
    ? await db
        .select({ st: s.students, av: s.avatars, col: s.avatarColors })
        .from(s.classroomMembers)
        .innerJoin(s.students, eq(s.students.id, s.classroomMembers.studentId))
        .leftJoin(s.avatars, eq(s.avatars.id, s.students.avatarId))
        .leftJoin(s.avatarColors, eq(s.avatarColors.id, s.students.avatarColorId))
        .where(eq(s.classroomMembers.classroomId, classroomId))
        .orderBy(asc(s.students.displayName))
    : await db
        .select({ st: s.students, av: s.avatars, col: s.avatarColors })
        .from(s.students)
        .leftJoin(s.avatars, eq(s.avatars.id, s.students.avatarId))
        .leftJoin(s.avatarColors, eq(s.avatarColors.id, s.students.avatarColorId))
        .where(eq(s.students.keptByProfileId, classroomId))
        .orderBy(asc(s.students.displayName));
  const ids = rows.map((r) => r.st.id);
  if (!ids.length) return [];
  const [reached, acc, streaks, bank, [fallbackColour]] = await Promise.all([
    db
      .select({ studentId: s.lessonRecords.studentId, page: sql<number>`max(${s.lessons.bookPage})` })
      .from(s.lessonRecords)
      .innerJoin(s.lessons, eq(s.lessons.id, s.lessonRecords.lessonId))
      .where(and(inArray(s.lessonRecords.studentId, ids), gte(s.lessonRecords.completedCount, 1)))
      .groupBy(s.lessonRecords.studentId),
    db
      .select({ studentId: s.lessonRecords.studentId, accuracy: sql<string>`avg(${s.lessonRecords.accuracy})` })
      .from(s.lessonRecords)
      .where(inArray(s.lessonRecords.studentId, ids))
      .groupBy(s.lessonRecords.studentId),
    db.select().from(s.streaks).where(inArray(s.streaks.studentId, ids)),
    db
      .select({ studentId: s.mistakeBank.studentId, n: count() })
      .from(s.mistakeBank)
      .where(and(inArray(s.mistakeBank.studentId, ids), isNull(s.mistakeBank.masteredAt)))
      .groupBy(s.mistakeBank.studentId),
    db.select().from(s.avatarColors).orderBy(asc(s.avatarColors.position)).limit(1),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  return rows.map(({ st, av, col }) => {
    const letter = st.useFirstLetter || !av ? initialOf(st.displayName) : (av.value ?? "");
    const streak = streaks.find((x) => x.studentId === st.id);
    const a = acc.find((x) => x.studentId === st.id)?.accuracy;
    return {
      id: st.id,
      name: st.displayName,
      avatar: { kind: av?.kind === "icon" && !st.useFirstLetter ? "icon" : "letter", value: letter },
      colorTokenKey: col?.tokenKey ?? fallbackColour?.tokenKey ?? "color.blue",
      username: st.username,
      reachedPage: reached.find((x) => x.studentId === st.id)?.page ?? null,
      accuracy: a == null ? null : Number(a),
      // A streak only counts while the student read today or yesterday.
      streak:
        streak?.lastActiveDay && Date.parse(today) - Date.parse(streak.lastActiveDay) <= 86_400_000
          ? streak.current
          : 0,
      bankCount: bank.find((x) => x.studentId === st.id)?.n ?? 0,
    };
  });
}

/** The teacher's overview for one classroom over the last `days` days. */
export async function classroomOverview(db: Db, classroomId: string, days = 7): Promise<Overview | null> {
  // A teacher's own group of readers has no class row: no name and no join code.
  const [row] = await db.select().from(s.classrooms).where(eq(s.classrooms.id, classroomId));
  const c = row ?? { id: classroomId, name: "", joinCode: "" };
  const students = await classroomStudents(db, classroomId);
  const ids = students.map((x) => x.id);
  const since = new Date(Date.now() - days * 86_400_000);
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  let kpis: Overview["kpis"] = { accuracy: null, lessonsDone: 0, bankWords: 0, readToday: 0 };
  let hardest: Overview["hardest"] = [];
  if (ids.length) {
    const [[done], [today], wrong] = await Promise.all([
      db
        .select({ n: count() })
        .from(s.sessions)
        .where(and(inArray(s.sessions.studentId, ids), gte(s.sessions.finishedAt, since))),
      db
        .select({ n: sql<number>`count(distinct ${s.sessions.studentId})` })
        .from(s.sessions)
        .where(and(inArray(s.sessions.studentId, ids), gte(s.sessions.finishedAt, dayStart))),
      db
        .select({ itemId: s.mistakeBank.itemId, n: count() })
        .from(s.mistakeBank)
        .where(and(inArray(s.mistakeBank.studentId, ids), isNull(s.mistakeBank.masteredAt)))
        .groupBy(s.mistakeBank.itemId)
        .orderBy(sql`count(*) desc`)
        .limit(5),
    ]);
    const rated = students.flatMap((x) => (x.accuracy == null ? [] : [x.accuracy]));
    kpis = {
      // The average of the students' own rates, as the table under it shows them, so the two always agree.
      accuracy: rated.length ? rated.reduce((n, x) => n + x, 0) / rated.length : null,
      lessonsDone: Number(done.n),
      bankWords: students.reduce((n, x) => n + x.bankCount, 0),
      readToday: Number(today.n),
    };
    const scripts = wrong.length
      ? await db
          .select({ id: s.items.id, script: s.items.script, card: s.items.card })
          .from(s.items)
          .where(
            inArray(
              s.items.id,
              wrong.map((w) => w.itemId),
            ),
          )
      : [];
    const segs = wrong.length
      ? await db
          .select()
          .from(s.itemSegments)
          .where(
            inArray(
              s.itemSegments.itemId,
              wrong.map((w) => w.itemId),
            ),
          )
          .orderBy(asc(s.itemSegments.position))
      : [];
    hardest = wrong.map((w) => ({
      itemId: w.itemId,
      script: scripts.find((x) => x.id === w.itemId)?.script ?? "naskh",
      card: (scripts.find((x) => x.id === w.itemId)?.card as { id?: string } | null)?.id ?? null,
      students: Number(w.n),
      segments: segs.filter((g) => g.itemId === w.itemId).map((g) => ({ text: g.text, role: g.roleKey })),
    }));
  }
  return { classroom: { id: c.id, name: c.name, joinCode: c.joinCode }, days, kpis, students, hardest };
}

export const hashPin = (pin: string) => {
  const salt = randomBytes(16).toString("hex");
  return `scrypt:${salt}:${scryptSync(pin, salt, 32).toString("hex")}`;
};

export const checkPin = (pin: string, stored: string) => {
  const [, salt, hash] = stored.split(":");
  return timingSafeEqual(scryptSync(pin, salt, 32), Buffer.from(hash, "hex"));
};

/** A teacher adds a student to a classroom: a name, and optionally a username and PIN for signing in. */
export async function addStudent(
  db: Db,
  input: {
    classroomId: string;
    teacherId: string;
    /** The teacher's own group of readers: the new reader is kept in their account, in no class. */
    own?: boolean;
    displayName: string;
    username?: string;
    pin?: string;
    avatarId?: string;
    avatarColorId?: string;
  },
) {
  return db.transaction(async (tx) => {
    const [st] = await tx
      .insert(s.students)
      .values({
        displayName: input.displayName,
        username: input.username || null,
        pinHash: input.pin ? hashPin(input.pin) : null,
        avatarId: input.avatarId ?? null,
        avatarColorId: input.avatarColorId ?? null,
        useFirstLetter: !input.avatarId,
        createdByTeacherId: input.teacherId,
        keptByProfileId: input.own ? input.teacherId : null,
      })
      .returning();
    if (!input.own) await tx.insert(s.classroomMembers).values({ classroomId: input.classroomId, studentId: st.id });
    return st;
  });
}

export async function removeStudent(db: Db, classroomId: string, studentId: string) {
  await db
    .delete(s.classroomMembers)
    .where(and(eq(s.classroomMembers.classroomId, classroomId), eq(s.classroomMembers.studentId, studentId)));
}

/** Whether the student is in the class, or (for a teacher's own group) a reader kept in that teacher's account. */
export async function isMember(db: Db, classroomId: string, studentId: string) {
  const [m] = await db
    .select()
    .from(s.classroomMembers)
    .where(and(eq(s.classroomMembers.classroomId, classroomId), eq(s.classroomMembers.studentId, studentId)));
  if (m) return true;
  const [kept] = await db
    .select({ id: s.students.id })
    .from(s.students)
    .where(and(eq(s.students.id, studentId), eq(s.students.keptByProfileId, classroomId)));
  return Boolean(kept);
}

// Join codes skip letters and digits that read alike (0/O, 1/I/L), since children type them.
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = (n = 6) => Array.from(randomBytes(n), (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");

/** A teacher opens a class; it gets a fresh join code that students type to sign in. */
export async function createClassroom(db: Db, teacherId: string, name: string) {
  for (let tries = 0; tries < 5; tries++) {
    const joinCode = newCode();
    const [taken] = await db
      .select({ id: s.classrooms.id })
      .from(s.classrooms)
      .where(eq(s.classrooms.joinCode, joinCode));
    if (taken) continue;
    const [room] = await db.insert(s.classrooms).values({ ownerTeacherId: teacherId, name, joinCode }).returning();
    return room;
  }
  throw new Error("No free join code");
}

/** Renames a class or archives it. An archived class leaves the lists; its students and progress stay. */
export async function updateClassroom(db: Db, classroomId: string, patch: { name?: string; archived?: boolean }) {
  const set: Partial<typeof s.classrooms.$inferInsert> = { updatedAt: new Date() };
  if (patch.name) set.name = patch.name;
  if (patch.archived !== undefined) set.archivedAt = patch.archived ? new Date() : null;
  await db.update(s.classrooms).set(set).where(eq(s.classrooms.id, classroomId));
}

/** Moves a student from one of the teacher's classes to another, keeping all their progress. */
export async function moveStudent(db: Db, fromId: string, toId: string, studentId: string) {
  await db.transaction(async (tx) => {
    await tx
      .delete(s.classroomMembers)
      .where(and(eq(s.classroomMembers.classroomId, fromId), eq(s.classroomMembers.studentId, studentId)));
    await tx.insert(s.classroomMembers).values({ classroomId: toId, studentId }).onConflictDoNothing();
  });
}
