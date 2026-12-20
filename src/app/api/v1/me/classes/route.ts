import { z } from "zod";

import { body, guard, privateJson, problem } from "@/lib/api";
import { classesAllowed } from "@/modules/classroom/service";
import { setSetting } from "@/modules/settings/service";
import { CLASSES_KEY } from "@/modules/settings/shared";

/**
 * A teacher turns classes on or off for themselves. Off, their pages show the readers kept in their account; their
 * classes, students and join codes stay as they are, ready for when they turn classes on again.
 */
export async function PUT(req: Request) {
  const g = await guard("classrooms.manage");
  if (g.error) return g.error;
  const b = await body(req, z.object({ on: z.boolean() }));
  if (b.error) return b.error;
  if (b.data.on && !(await classesAllowed(g.db))) return problem(403, "Classes are turned off");
  const out = await setSetting(g.db, "teacher", g.viewer.profileId, CLASSES_KEY, b.data.on);
  return out.ok ? privateJson(out) : problem(400, out.error);
}
