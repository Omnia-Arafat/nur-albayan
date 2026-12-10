import { z } from "zod";

import { body, guard, privateJson, problem } from "@/lib/api";
import { setIssueStatus } from "@/modules/issues/service";
import { ISSUE_STATUSES } from "@/modules/issues/shared";

/** Moves a report along: new, being worked on, done. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/v1/admin/issues/[id]">) {
  const g = await guard("issues.manage");
  if (g.error) return g.error;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return problem(404, "No such report");
  const b = await body(req, z.object({ status: z.enum(ISSUE_STATUSES) }));
  if (b.error) return b.error;
  return (await setIssueStatus(g.db, id, b.data.status)) ? privateJson({ ok: true }) : problem(404, "No such report");
}
