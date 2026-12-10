import { z } from "zod";

import { getDb } from "@/db/client";
import { body, guard, privateJson, problem } from "@/lib/api";
import { getViewer } from "@/modules/auth/viewer";
import { setSetting } from "@/modules/settings/service";
import { isStaff, timerFor } from "@/modules/teach/service";

/** The class timer for the signed-in person: off for anyone who is not staff. */
export async function GET() {
  const db = await getDb();
  const viewer = await getViewer(db);
  if (!viewer || !isStaff(viewer)) return privateJson({ enabled: false, presets: [], siteEnabled: true, mine: [] });
  return privateJson(await timerFor(db, viewer));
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
