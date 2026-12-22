import "server-only";

import { and, desc, eq, isNull } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { supabaseConfigured } from "@/lib/supabase/server";
import { socialProviders } from "@/modules/auth/redirect";
import { studentSignInReady } from "@/modules/auth/student-session";
import { localSignIn, type Viewer } from "@/modules/auth/viewer";
import { classesOn } from "@/modules/classroom/service";
import type { settingsAt } from "@/modules/settings/service";
import { SITE_CLASSES_KEY } from "@/modules/settings/shared";

/**
 * Who is signed in (if anyone) and which sign-in methods this site offers: GET /api/v1/me, and the boot. `site` is the
 * platform's settings as the server keeps them, so a visitor who is not signed in costs the database nothing.
 */
export async function meFor(db: Db, viewer: Viewer | null, site: Awaited<ReturnType<typeof settingsAt>>) {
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
  // A teacher who works without classes has one group, the readers kept in their account, named by their id.
  const teaches = viewer?.permissions.includes("classrooms.manage");
  const ownGroup = viewer && teaches && !(await classesOn(db, viewer)) ? viewer.profileId : null;
  return {
    viewer: viewer && {
      name: viewer.displayName,
      roleKey: viewer.roleKey,
      staff: viewer.permissions.includes("reports.view"),
      ownGroup,
    },
    student: student ?? null,
    teacher: teacher?.name ?? null,
    methods: {
      email: supabaseConfigured(),
      local: localSignIn(),
      social: supabaseConfigured() ? socialProviders() : [],
      student: studentSignInReady() && site.find((r) => r.key === SITE_CLASSES_KEY)?.value !== false,
    },
  };
}
