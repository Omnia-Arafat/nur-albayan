import { z } from "zod";

import { body, guard, privateJson, problem } from "@/lib/api";
import { audioState, homeworkRow, reviewHomework } from "@/modules/homework/audio";

/** The teacher's own recorded homework, or the problem to return. */
async function own(token: string) {
  const g = await guard("classrooms.manage");
  if (g.error) return { error: g.error } as const;
  const h = await homeworkRow(g.db, token);
  if (!h || h.audioMode === "none" || h.teacherProfileId !== g.viewer.profileId)
    return { error: problem(404, "Unknown homework") } as const;
  return { db: g.db, h } as const;
}

/** What the learner sent, for the teacher to hear and mark. */
export async function GET(_req: Request, ctx: RouteContext<"/api/v1/homework/[token]/review">) {
  const o = await own((await ctx.params).token);
  if ("error" in o) return o.error;
  return privateJson(await audioState(o.db, o.h));
}

const review = z.object({
  review: z.enum(["accepted", "redo"]),
  note: z.string().max(500).default(""),
  redoItems: z.array(z.string().min(1).max(80)).max(200).default([]),
});

/** The teacher's verdict: accepted, or read again (on cards: which ones), with a short note. */
export async function POST(req: Request, ctx: RouteContext<"/api/v1/homework/[token]/review">) {
  const o = await own((await ctx.params).token);
  if ("error" in o) return o.error;
  const b = await body(req, review);
  if (b.error) return b.error;
  await reviewHomework(o.db, o.h, b.data);
  return privateJson(await audioState(o.db, (await homeworkRow(o.db, o.h.token)) ?? o.h));
}
