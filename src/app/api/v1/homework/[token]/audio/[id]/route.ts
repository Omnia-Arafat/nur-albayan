import { z } from "zod";

import { getDb } from "@/db/client";
import { body, privateJson, problem } from "@/lib/api";
import { heardRecording, homeworkRow, markRecording } from "@/modules/homework/audio";
import { readLocal, writeLocal } from "@/modules/homework/audio-store";
import * as s from "@/db/schema";
import { and, eq, isNull } from "drizzle-orm";
import { CARD_MAX_BYTES, PAGE_MAX_BYTES } from "@/modules/homework/shared";

type Ctx = RouteContext<"/api/v1/homework/[token]/audio/[id]">;

/** The parent's Right or Try again on a card's recording. */
export async function PATCH(req: Request, ctx: Ctx) {
  const { token, id } = await ctx.params;
  const db = await getDb();
  const h = await homeworkRow(db, token);
  if (!h) return problem(404, "Unknown homework");
  const b = await body(req, z.object({ mark: z.enum(["correct", "wrong"]) }));
  if (b.error) return b.error;
  if (!(await markRecording(db, h, id, b.data.mark))) return problem(409, "Cannot mark this recording");
  return privateJson({ ok: true });
}

/** The local database only (in place of the store's signed link): keeps a sent file beside the database. */
export async function PUT(req: Request, ctx: Ctx) {
  const { token, id } = await ctx.params;
  const db = await getDb();
  const h = await homeworkRow(db, token);
  if (!h) return problem(404, "Unknown homework");
  const [r] = await db
    .select()
    .from(s.homeworkRecordings)
    .where(
      and(
        eq(s.homeworkRecordings.id, id),
        eq(s.homeworkRecordings.homeworkId, h.id),
        isNull(s.homeworkRecordings.confirmedAt),
      ),
    );
  if (!r) return problem(404, "Unknown recording");
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > (r.itemId === null ? PAGE_MAX_BYTES : CARD_MAX_BYTES)) return problem(413, "Too big");
  if (!(await writeLocal(r.path, bytes))) return problem(404, "Not here");
  return privateJson({ ok: true });
}

/** The local database only: a kept recording's file. */
export async function GET(_req: Request, ctx: Ctx) {
  const { token, id } = await ctx.params;
  const db = await getDb();
  const h = await homeworkRow(db, token);
  const r = h && (await heardRecording(db, h, id));
  const bytes = r && (await readLocal(r.path));
  if (!r || !bytes) return problem(404, "Unknown recording");
  return new Response(Buffer.from(bytes), {
    headers: { "content-type": r.mime, "cache-control": "private, no-store" },
  });
}
