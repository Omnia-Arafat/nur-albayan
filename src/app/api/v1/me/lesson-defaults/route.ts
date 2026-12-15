import { z } from "zod";

import { body, guard, privateJson, problem } from "@/lib/api";
import { setSetting } from "@/modules/settings/service";
import { LESSON_DEFAULTS } from "@/modules/settings/shared";

/**
 * A teacher's own defaults for lessons (breaks on or off): they apply on the teacher's device and in their classes,
 * unless a class or a reader sets its own.
 */
export async function PUT(req: Request) {
  const g = await guard("classrooms.manage");
  if (g.error) return g.error;
  const b = await body(req, z.object({ key: z.enum(LESSON_DEFAULTS), value: z.unknown() }));
  if (b.error) return b.error;
  const out = await setSetting(g.db, "teacher", g.viewer.profileId, b.data.key, b.data.value);
  return out.ok ? privateJson(out) : problem(400, out.error);
}
