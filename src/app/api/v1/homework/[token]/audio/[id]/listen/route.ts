import { getDb } from "@/db/client";
import { problem } from "@/lib/api";
import { heardRecording, homeworkRow } from "@/modules/homework/audio";
import { listenUrl } from "@/modules/homework/audio-store";

/**
 * Hears a recording: a redirect to a link that works for a few minutes, made when it is pressed (so an audio
 * element can use this address directly, and nothing is fetched before someone listens).
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/v1/homework/[token]/audio/[id]/listen">) {
  const { token, id } = await ctx.params;
  const db = await getDb();
  const h = await homeworkRow(db, token);
  const r = h && (await heardRecording(db, h, id));
  if (!r) return problem(404, "Unknown recording");
  const url = await listenUrl(r.path, `/api/v1/homework/${token}/audio/${id}`);
  if (!url) return problem(503, "Cannot be heard now");
  return new Response(null, { status: 302, headers: { location: url, "cache-control": "private, no-store" } });
}
