import { z } from "zod";

import { guard, privateJson, problem } from "@/lib/api";
import { deleteNotice } from "@/modules/teachers/service";

/** Takes a message back: it leaves every teacher's inbox, and its numbers go with it. */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/v1/admin/notices/[id]">) {
  const g = await guard("settings.platform");
  if (g.error) return g.error;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return problem(404, "No such message");
  return (await deleteNotice(g.db, id)) ? privateJson({ ok: true }) : problem(404, "No such message");
}
