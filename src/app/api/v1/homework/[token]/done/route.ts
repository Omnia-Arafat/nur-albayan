import { getDb } from "@/db/client";
import { privateJson, problem } from "@/lib/api";
import { markHomeworkDone } from "@/modules/homework/service";

/** The learner finished the homework page's challenge. The link's token is the only key: no account is needed. */
export async function POST(_req: Request, ctx: RouteContext<"/api/v1/homework/[token]/done">) {
  const { token } = await ctx.params;
  const db = await getDb();
  if (!(await markHomeworkDone(db, token))) return problem(404, "Unknown homework");
  return privateJson({ ok: true });
}
