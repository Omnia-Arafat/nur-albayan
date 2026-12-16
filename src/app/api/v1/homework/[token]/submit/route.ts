import { z } from "zod";

import { getDb } from "@/db/client";
import { body, privateJson, problem } from "@/lib/api";
import { homeworkRow, submitHomework } from "@/modules/homework/audio";
import { cachedLesson } from "@/modules/site/cached";
import { challengeItems } from "@/modules/homework/cards";

/** Sends a recorded homework to the teacher, once every part of it is recorded (and every card marked). */
export async function POST(req: Request, ctx: RouteContext<"/api/v1/homework/[token]/submit">) {
  const { token } = await ctx.params;
  const db = await getDb();
  const h = await homeworkRow(db, token);
  if (!h || h.audioMode === "none") return problem(404, "Unknown homework");
  const b = await body(req, z.object({ locale: z.string().min(2).max(10) }));
  if (b.error) return b.error;
  const lesson = h.audioMode === "cards" ? await cachedLesson(h.bookPage, b.data.locale) : null;
  const sent = await submitHomework(db, h, lesson ? challengeItems(lesson) : []);
  if ("error" in sent) return problem(sent.error === "expired" ? 410 : 409, "Not sent", sent.error);
  return privateJson({ ok: true });
}
