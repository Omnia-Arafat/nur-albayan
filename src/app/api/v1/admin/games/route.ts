import { z } from "zod";

import { body, guard, privateJson, problem } from "@/lib/api";
import { allGames, setGameEnabled } from "@/modules/games/admin";
import { siteChanged } from "@/modules/site/cached";

export async function GET(req: Request) {
  const g = await guard("settings.platform");
  if (g.error) return g.error;
  return privateJson(await allGames(g.db, new URL(req.url).searchParams.get("locale") ?? ""));
}

/** Turns a game on or off for everyone; a game that is off shows to no learner and no teacher can turn it on. */
export async function PUT(req: Request) {
  const g = await guard("settings.platform");
  if (g.error) return g.error;
  const b = await body(req, z.object({ key: z.string(), enabled: z.boolean() }));
  if (b.error) return b.error;
  if (!(await setGameEnabled(g.db, b.data.key, b.data.enabled))) return problem(404, "No such game");
  siteChanged();
  return privateJson({ ok: true, key: b.data.key, enabled: b.data.enabled });
}
