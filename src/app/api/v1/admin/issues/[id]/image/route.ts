import { z } from "zod";

import { guard, problem } from "@/lib/api";
import { readImage } from "@/modules/issues/images";
import { issueImagePath } from "@/modules/issues/service";

/** A report's screenshot, for those who review reports only. */
export async function GET(_req: Request, ctx: RouteContext<"/api/v1/admin/issues/[id]/image">) {
  const g = await guard("issues.manage");
  if (g.error) return g.error;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success || !(await issueImagePath(g.db, id))) return problem(404, "No screenshot");
  const bytes = await readImage(id);
  if (!bytes) return problem(404, "No screenshot");
  return new Response(Buffer.from(bytes), {
    headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=3600" },
  });
}
