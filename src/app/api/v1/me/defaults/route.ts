import { z } from "zod";

import { body, guard, privateJson, problem } from "@/lib/api";
import { setSetting, settingsAt } from "@/modules/settings/service";
import { isReaderDefault } from "@/modules/settings/shared";

/**
 * A teacher's own settings for all their readers: they apply on the teacher's device and to their classes'
 * students, unless a class sets its own or a reader changes it for themselves.
 */
export async function PUT(req: Request) {
  const g = await guard("classrooms.manage");
  if (g.error) return g.error;
  const b = await body(req, z.object({ key: z.string().min(1).max(80), value: z.unknown() }));
  if (b.error) return b.error;
  const def = (await settingsAt(g.db, "teacher", g.viewer.profileId)).find((d) => d.key === b.data.key);
  if (!def || !isReaderDefault(def)) return problem(400, "not a setting for all readers");
  const out = await setSetting(g.db, "teacher", g.viewer.profileId, b.data.key, b.data.value);
  return out.ok ? privateJson(out) : problem(400, out.error);
}
