import { z } from "zod";

import { getDb } from "@/db/client";
import { body, privateJson, problem } from "@/lib/api";
import { confirmRecording, homeworkRow } from "@/modules/homework/audio";

/** The file is sent: the server checks it is there and within its size, then counts it. */
export async function POST(req: Request, ctx: RouteContext<"/api/v1/homework/[token]/audio/[id]/confirm">) {
  const { token, id } = await ctx.params;
  const db = await getDb();
  const h = await homeworkRow(db, token);
  if (!h) return problem(404, "Unknown homework");
  const b = await body(req, z.object({ durationMs: z.number().min(0).max(10 * 60_000) }));
  if (b.error) return b.error;
  const done = await confirmRecording(db, h, id, b.data.durationMs);
  if ("error" in done) return problem(done.error === "size" ? 413 : 404, "Recording not kept", done.error);
  return privateJson({ ok: true });
}
