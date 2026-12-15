import { body, guard, privateJson, problem } from "@/lib/api";
import { isMember, ownsClassroom } from "@/modules/classroom/service";
import { claimDeviceProgress, progressSnapshot } from "@/modules/progress/claim";
import { localProfile } from "@/modules/progress/local";

type Ctx = RouteContext<"/api/v1/classrooms/[id]/students/[studentId]/progress">;

/** Only the teacher of the class, for a student in it. */
async function check(ctx: Ctx) {
  const g = await guard("students.grade");
  if (g.error) return { error: g.error };
  const { id, studentId } = await ctx.params;
  if (!(await ownsClassroom(g.db, g.viewer, id)) || !(await isMember(g.db, id, studentId)))
    return { error: problem(404, "No such student in this class") };
  return { g, studentId };
}

/** A class student's record as a device reader, so their teacher can read with them on the teacher's device. */
export async function GET(_req: Request, ctx: Ctx) {
  const c = await check(ctx);
  if (c.error) return c.error;
  const profile = await progressSnapshot(c.g.db, c.studentId);
  return profile ? privateJson({ studentId: c.studentId, profile }) : problem(404, "No such student");
}

/** What the student read with their teacher on the teacher's device, saved to their record (safe to repeat). */
export async function POST(req: Request, ctx: Ctx) {
  const c = await check(ctx);
  if (c.error) return c.error;
  const b = await body(req, localProfile);
  if (b.error) return b.error;
  await claimDeviceProgress(c.g.db, { studentId: c.studentId }, b.data);
  return privateJson({ studentId: c.studentId });
}
