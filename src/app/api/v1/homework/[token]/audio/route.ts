import { after } from "next/server";
import { z } from "zod";

import { getDb } from "@/db/client";
import { body, privateJson, problem } from "@/lib/api";
import { audioState, expired, homeworkRow, purgeAudio, startRecording } from "@/modules/homework/audio";
import { uploadUrl } from "@/modules/homework/audio-store";
import { CARD_MAX_BYTES, PAGE_MAX_BYTES } from "@/modules/homework/shared";

/**
 * A recorded homework, from its link (the token is the only key): what has been recorded, sent and marked. Opening a
 * link also deletes a few recordings that are past their days.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/v1/homework/[token]/audio">) {
  const { token } = await ctx.params;
  const db = await getDb();
  const h = await homeworkRow(db, token);
  if (!h || h.audioMode === "none") return problem(404, "Unknown homework");
  after(() => purgeAudio(db).catch(() => 0));
  if (expired(h)) return problem(410, "This homework has ended");
  return privateJson(await audioState(db, h));
}

const start = z.object({
  itemId: z.string().min(1).max(80).nullable(),
  mime: z.string().min(1).max(60),
  bytes: z.number().int().positive().max(Math.max(PAGE_MAX_BYTES, CARD_MAX_BYTES)),
});

/** A new recording: its id and the link to send the file to (PUT, with the file's type). */
export async function POST(req: Request, ctx: RouteContext<"/api/v1/homework/[token]/audio">) {
  const { token } = await ctx.params;
  const db = await getDb();
  const h = await homeworkRow(db, token);
  if (!h || h.audioMode === "none") return problem(404, "Unknown homework");
  if (expired(h)) return problem(410, "This homework has ended");
  const b = await body(req, start);
  if (b.error) return b.error;
  const made = await startRecording(db, h, b.data);
  if ("error" in made)
    return made.error === "closed"
      ? problem(409, "Not open for recording")
      : problem(made.error === "size" ? 413 : 415, "Recording refused", made.error);
  const url = await uploadUrl(made.path, `/api/v1/homework/${token}/audio/${made.id}`);
  if (!url) return problem(503, "Recordings cannot be kept now");
  return privateJson({ id: made.id, url }, 201);
}
