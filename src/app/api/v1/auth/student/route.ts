import { cookies } from "next/headers";
import { z } from "zod";

import { getDb } from "@/db/client";
import { body, privateJson, problem } from "@/lib/api";
import {
  checkStudentPin,
  STUDENT_COOKIE,
  studentCookie,
  studentSignInReady,
  studentToken,
} from "@/modules/auth/student-session";
import { classesAllowed } from "@/modules/classroom/service";

/** A class student signs in with the class code, their username and PIN (no email). */
export async function POST(req: Request) {
  if (!studentSignInReady()) return problem(503, "Student sign-in is not set up yet");
  const b = await body(
    req,
    z.object({
      joinCode: z.string().trim().min(4).max(12),
      username: z.string().trim().min(1).max(40),
      pin: z.string().regex(/^\d{4,6}$/),
    }),
  );
  if (b.error) return b.error;
  const db = await getDb();
  // Students sign in with a class code: none while the site's classes are off.
  if (!(await classesAllowed(db))) return problem(403, "Classes are turned off");
  const r = await checkStudentPin(db, b.data);
  if (!r.ok) return problem(r.reason === "locked" ? 429 : 401, "Sign-in failed", { reason: r.reason });
  const token = studentToken(r.studentId);
  (await cookies()).set(STUDENT_COOKIE, token.value, studentCookie(token.maxAge));
  return privateJson({ ok: true });
}
