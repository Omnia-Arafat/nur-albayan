import { z } from "zod";

import { getDb } from "@/db/client";
import { body, problem } from "@/lib/api";
import { can, getViewer } from "@/modules/auth/viewer";
import { addLearnerUse, addTeacherUse, cleanUses } from "@/modules/usage/service";

const schema = z.object({
  // Ten minutes of time counted only while staff use the site (the browser sends before 540 s); more is not believed.
  seconds: z.number().int().min(0).max(600),
  uses: z.record(z.string().max(40), z.number().int()).refine((u) => Object.keys(u).length <= 60),
});

/**
 * How the site was used since the last report, every ten minutes or so (components/app/usage). A teacher's report adds
 * to their own day; anyone else's only to the plain counts of each tool, with no name and no time.
 */
export async function POST(req: Request) {
  const b = await body(req, schema);
  if (b.error) return b.error;
  const db = await getDb();
  const viewer = await getViewer(db);
  const uses = cleanUses(b.data.uses);
  try {
    if (viewer?.profileId && can(viewer, "classrooms.manage"))
      await addTeacherUse(db, viewer.profileId, b.data.seconds, uses);
    else await addLearnerUse(db, uses);
  } catch {
    return problem(503, "Not saved");
  }
  return new Response(null, { status: 204 });
}
