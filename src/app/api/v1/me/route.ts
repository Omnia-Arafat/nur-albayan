import { and, eq, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { z } from "zod";

import { getDb } from "@/db/client";
import * as s from "@/db/schema";
import { body, guard, privateJson, problem } from "@/lib/api";
import { meFor } from "@/modules/auth/me";
import { renewedStudentToken, STUDENT_COOKIE, studentCookie } from "@/modules/auth/student-session";
import { getViewer } from "@/modules/auth/viewer";
import { cachedPlatformSettings } from "@/modules/site/cached";

/** Who is signed in (if anyone) and which sign-in methods this site offers. */
export async function GET() {
  const db = await getDb();
  // A class student's session renews itself while they keep using the site.
  const jar = await cookies();
  const renewed = renewedStudentToken(jar.get(STUDENT_COOKIE)?.value);
  if (renewed) jar.set(STUDENT_COOKIE, renewed.value, studentCookie(renewed.maxAge));
  const [viewer, site] = await Promise.all([getViewer(db), cachedPlatformSettings()]);
  return privateJson(await meFor(db, viewer, site));
}

const rename = z.object({ name: z.string().trim().min(1).max(24) });

/**
 * A learner renames themselves. Only one with no teacher: in a class the name is what the teacher and the class see,
 * and the teacher changes it.
 */
export async function PATCH(req: Request) {
  const g = await guard("progress.own");
  if (g.error) return g.error;
  const b = await body(req, rename);
  if (b.error) return b.error;
  const [student] = await g.db
    .select({ id: s.students.id })
    .from(s.students)
    .where(g.viewer.studentId ? eq(s.students.id, g.viewer.studentId) : eq(s.students.profileId, g.viewer.profileId));
  if (!student) return problem(404, "no learner in this account");
  const [inClass] = await g.db
    .select({ id: s.classrooms.id })
    .from(s.classroomMembers)
    .innerJoin(s.classrooms, eq(s.classrooms.id, s.classroomMembers.classroomId))
    .where(and(eq(s.classroomMembers.studentId, student.id), isNull(s.classrooms.archivedAt)))
    .limit(1);
  if (inClass) return problem(403, "the teacher names a learner in a class");
  await g.db
    .update(s.students)
    .set({ displayName: b.data.name, updatedAt: new Date() })
    .where(eq(s.students.id, student.id));
  return privateJson({ name: b.data.name });
}
