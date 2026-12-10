import { z } from "zod";

import { body, guard, privateJson, problem } from "@/lib/api";
import { saveNote, studentNotes } from "@/modules/classroom/notes";
import { isMember, ownsClassroom } from "@/modules/classroom/service";

type Ctx = RouteContext<"/api/v1/classrooms/[id]/students/[studentId]/notes">;

/** The teacher's own classes only, and only a student of that class. */
async function open(ctx: Ctx) {
  const g = await guard("students.grade");
  if (g.error) return g;
  const { id, studentId } = await ctx.params;
  if (!z.uuid().safeParse(studentId).success || !(await ownsClassroom(g.db, g.viewer, id)))
    return { error: problem(404, "No such classroom") };
  if (!(await isMember(g.db, id, studentId))) return { error: problem(404, "No such student in this class") };
  return { ...g, studentId };
}

/** A missing table means the database has not had this release's migration yet. */
const notReady = (e: unknown) =>
  /teacher_notes/.test(String((e as { message?: string })?.message ?? e))
    ? problem(503, "Teacher notes are not set up on this database yet")
    : null;

/** The student's notes, one per page. */
export async function GET(_req: Request, ctx: Ctx) {
  const g = await open(ctx);
  if (g.error) return g.error;
  try {
    return privateJson(await studentNotes(g.db, g.studentId));
  } catch (e) {
    const r = notReady(e);
    if (r) return r;
    throw e;
  }
}

/** Saves the note on one page; an empty note is removed. */
export async function PUT(req: Request, ctx: Ctx) {
  const g = await open(ctx);
  if (g.error) return g.error;
  const b = await body(
    req,
    z.object({
      bookPage: z.number().int().positive(),
      rating: z.number().int().min(1).max(5).nullable(),
      body: z.string().max(2000),
    }),
  );
  if (b.error) return b.error;
  try {
    const out = await saveNote(g.db, { ...b.data, studentId: g.studentId, authorId: g.viewer.profileId });
    return out === false ? problem(404, "No such page") : privateJson({ note: out });
  } catch (e) {
    const r = notReady(e);
    if (r) return r;
    throw e;
  }
}
