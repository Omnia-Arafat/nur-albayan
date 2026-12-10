import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "@/db/client";
import * as s from "@/db/schema";
import { body, guard, privateJson, problem } from "@/lib/api";
import { supabaseConfigured } from "@/lib/supabase/server";
import { socialProviders } from "@/modules/auth/redirect";
import { studentSignInReady } from "@/modules/auth/student-session";
import { getViewer, localSignIn } from "@/modules/auth/viewer";

/** Who is signed in (if anyone) and which sign-in methods this site offers. */
export async function GET() {
  const db = await getDb();
  const viewer = await getViewer(db);
  const [student] = viewer
    ? await db
        .select({ id: s.students.id, claimedAt: s.students.claimedAt })
        .from(s.students)
        .where(viewer.studentId ? eq(s.students.id, viewer.studentId) : eq(s.students.profileId, viewer.profileId))
    : [];
  // The teacher of the student's class (the one joined last), named on certificates.
  const [teacher] = student
    ? await db
        .select({ name: s.profiles.displayName })
        .from(s.classroomMembers)
        .innerJoin(s.classrooms, eq(s.classrooms.id, s.classroomMembers.classroomId))
        .innerJoin(s.profiles, eq(s.profiles.id, s.classrooms.ownerTeacherId))
        .where(and(eq(s.classroomMembers.studentId, student.id), isNull(s.classrooms.archivedAt)))
        .orderBy(desc(s.classroomMembers.joinedAt))
        .limit(1)
    : [];
  return privateJson({
    viewer: viewer && {
      name: viewer.displayName,
      roleKey: viewer.roleKey,
      staff: viewer.permissions.includes("reports.view"),
    },
    student: student ?? null,
    teacher: teacher?.name ?? null,
    methods: {
      email: supabaseConfigured(),
      local: localSignIn(),
      social: supabaseConfigured() ? socialProviders() : [],
      student: studentSignInReady(),
    },
  });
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
