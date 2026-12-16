import { z } from "zod";

import { getDb } from "@/db/client";
import { body, guard, privateJson, problem } from "@/lib/api";
import { getViewer } from "@/modules/auth/viewer";
import { setSetting } from "@/modules/settings/service";
import { cachedPlatformSettings } from "@/modules/site/cached";
import { teachToolsFor } from "@/modules/teach/service";
import { TEACH_BOARD, TEACH_GUIDANCE, TEACH_PRAISE, TEACH_REPORT } from "@/modules/teach/tools";

/** The teaching tools side bar for this person: everyone gets the site's choice, staff add their own. */
export async function GET() {
  const db = await getDb();
  return privateJson(await teachToolsFor(db, await getViewer(db), await cachedPlatformSettings()));
}

/**
 * A teacher's (or admin's) own choice for the side bar (switch it off, hide some of its tools, or leave out board
 * mode) and for their lesson screen (its top bar's buttons, the menu's guidance).
 */
export async function PUT(req: Request) {
  const g = await guard("reports.view");
  if (g.error) return g.error;
  const b = await body(
    req,
    z.object({ key: z.enum(["teach.toolsEnabled", "teach.toolsHidden", TEACH_BOARD, TEACH_PRAISE, TEACH_REPORT, TEACH_GUIDANCE]), value: z.unknown() }),
  );
  if (b.error) return b.error;
  const out = await setSetting(g.db, "teacher", g.viewer.profileId, b.data.key, b.data.value);
  return out.ok ? privateJson(out) : problem(400, out.error);
}
