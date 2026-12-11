import { z } from "zod";

import { getDb } from "@/db/client";
import { body, guard, privateJson, problem } from "@/lib/api";
import { getViewer } from "@/modules/auth/viewer";
import { setSetting } from "@/modules/settings/service";
import { cachedPlatformSettings } from "@/modules/site/cached";
import { timerFor } from "@/modules/teach/service";

/** The class timer for this person: everyone gets the site's choice, staff add their own. */
export async function GET() {
  const db = await getDb();
  return privateJson(await timerFor(db, await getViewer(db), await cachedPlatformSettings()));
}

/** A teacher's (or admin's) own choice for the timer: switch it off, or set their ready-made times. */
export async function PUT(req: Request) {
  const g = await guard("reports.view");
  if (g.error) return g.error;
  const b = await body(req, z.object({ key: z.enum(["timer.enabled", "timer.presets"]), value: z.unknown() }));
  if (b.error) return b.error;
  const out = await setSetting(g.db, "teacher", g.viewer.profileId, b.data.key, b.data.value);
  return out.ok ? privateJson(out) : problem(400, out.error);
}
