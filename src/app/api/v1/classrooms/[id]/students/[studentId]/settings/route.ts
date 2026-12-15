import { z } from "zod";

import { body, guard, privateJson, problem } from "@/lib/api";
import { isMember, ownsClassroom } from "@/modules/classroom/service";
import { setStudentSetting } from "@/modules/settings/service";

/** The teacher sets one of a student's own settings for them, or takes it out (value null) so the class's applies. */
export async function PUT(req: Request, ctx: RouteContext<"/api/v1/classrooms/[id]/students/[studentId]/settings">) {
  const g = await guard("classrooms.manage");
  if (g.error) return g.error;
  const { id, studentId } = await ctx.params;
  if (!(await ownsClassroom(g.db, g.viewer, id)) || !(await isMember(g.db, id, studentId)))
    return problem(404, "No such student in this class");
  const b = await body(req, z.object({ key: z.string().min(1).max(80), value: z.unknown() }));
  if (b.error) return b.error;
  const out = await setStudentSetting(g.db, studentId, b.data.key, b.data.value ?? null);
  return out.ok ? privateJson(out) : problem(400, out.error);
}
