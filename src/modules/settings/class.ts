import "server-only";

import { and, asc, eq, inArray, isNull } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import type { Viewer } from "@/modules/auth/viewer";
import { classesAllowed } from "@/modules/classroom/service";

/** Settings that add up across classes instead of the first class winning. */
const UNION = new Set(["games.hidden", "class.locked"]);

/**
 * What a signed-in person's teachers and classes set, to apply on their device: for a student, the
 * classes they belong to and those classes' teachers; for a teacher, their own classes. A class's value
 * wins over its teacher's; with several classes the first one joined (or made) wins, except for lists such
 * as hidden games, which add up.
 */
export async function classSettingsFor(db: Db, viewer: Viewer): Promise<Record<string, unknown>> {
  // While the site's classes are off no class applies its settings; a teacher's own still do, on their device and
  // on the devices of the students kept in their account.
  const allowed = await classesAllowed(db);
  const studentId =
    viewer.studentId ??
    (await db.select({ id: s.students.id }).from(s.students).where(eq(s.students.profileId, viewer.profileId)))[0]?.id;
  const joined =
    allowed && studentId
      ? await db
          .select({ id: s.classrooms.id, teacher: s.classrooms.ownerTeacherId })
          .from(s.classroomMembers)
          .innerJoin(s.classrooms, eq(s.classrooms.id, s.classroomMembers.classroomId))
          .where(and(eq(s.classroomMembers.studentId, studentId), isNull(s.classrooms.archivedAt)))
          .orderBy(asc(s.classroomMembers.joinedAt))
      : [];
  const owned =
    allowed && viewer.permissions.includes("classrooms.manage")
      ? await db
          .select({ id: s.classrooms.id, teacher: s.classrooms.ownerTeacherId })
          .from(s.classrooms)
          .where(and(eq(s.classrooms.ownerTeacherId, viewer.profileId), isNull(s.classrooms.archivedAt)))
          .orderBy(asc(s.classrooms.createdAt))
      : [];
  const classes = [...joined, ...owned];
  // A teacher's own choices (breaks in lessons, say) apply on their device even before they have a class.
  const own = viewer.permissions.includes("classrooms.manage") ? [viewer.profileId] : [];
  if (!allowed && studentId) {
    const [kept] = await db
      .select({ by: s.students.keptByProfileId })
      .from(s.students)
      .where(eq(s.students.id, studentId));
    if (kept?.by) own.push(kept.by);
  }
  if (!classes.length && !own.length) return {};
  const teachers = [...new Set([...own, ...classes.map((c) => c.teacher)])];
  const rows = await db
    .select()
    .from(s.settings)
    .where(
      and(
        inArray(s.settings.scope, ["teacher", "classroom"]),
        inArray(s.settings.scopeId, [...teachers, ...classes.map((c) => c.id)]),
      ),
    );
  const out: Record<string, unknown> = {};
  // Teachers first, then classes, each in order; the first value set wins at each level.
  const levels = [teachers.map((id) => ["teacher", id]), classes.map((c) => ["classroom", c.id])];
  for (const level of levels) {
    const here: Record<string, unknown> = {};
    for (const [scope, id] of level)
      for (const r of rows.filter((x) => x.scope === scope && x.scopeId === id)) {
        if (UNION.has(r.key))
          here[r.key] = [...new Set([...((here[r.key] as string[]) ?? []), ...(r.value as string[])])];
        else if (!(r.key in here)) here[r.key] = r.value;
      }
    Object.assign(out, here);
  }
  return out;
}
