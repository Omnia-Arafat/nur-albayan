import { z } from "zod";

import { body, guard, privateJson, problem } from "@/lib/api";
import { markNotice } from "@/modules/teachers/service";

/** The teacher saw a message, pressed its button, or closed it. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/v1/me/notices/[id]">) {
  const g = await guard("classrooms.manage");
  if (g.error) return g.error;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return problem(404, "No such message");
  const b = await body(req, z.object({ action: z.enum(["seen", "click", "close"]) }));
  if (b.error) return b.error;
  return (await markNotice(g.db, g.viewer.profileId, id, b.data.action))
    ? privateJson({ ok: true })
    : problem(404, "No such message");
}
