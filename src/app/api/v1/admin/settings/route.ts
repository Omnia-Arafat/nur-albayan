import { z } from "zod";

import { body, guard, privateJson, problem } from "@/lib/api";
import { keepClassStudents, releaseClassStudents } from "@/modules/classroom/service";
import { setSetting, settingsAt } from "@/modules/settings/service";
import { SITE_CLASSES_KEY } from "@/modules/settings/shared";
import { siteChanged } from "@/modules/site/cached";

export async function GET() {
  const g = await guard("settings.platform");
  if (g.error) return g.error;
  return privateJson(await settingsAt(g.db, "platform", null));
}

export async function PUT(req: Request) {
  const g = await guard("settings.platform");
  if (g.error) return g.error;
  const b = await body(req, z.object({ key: z.string(), value: z.unknown() }));
  if (b.error) return b.error;
  const out = await setSetting(g.db, "platform", null, b.data.key, b.data.value);
  if (!out.ok) return problem(400, out.error);
  siteChanged();
  // Classes turned off for the whole site: their students move to their teachers' own lists; on again, they go back.
  if (b.data.key === SITE_CLASSES_KEY) await (out.value === false ? keepClassStudents : releaseClassStudents)(g.db);
  return privateJson(out);
}
