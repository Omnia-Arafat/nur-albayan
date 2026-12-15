import { body, guard, privateJson } from "@/lib/api";
import { publishNotice } from "@/modules/teachers/service";
import { noticeInput } from "@/modules/teachers/shared";

/** Sends a message to the teachers it names, or else to those who meet its conditions now, and says how many got it. */
export async function POST(req: Request) {
  const g = await guard("settings.platform");
  if (g.error) return g.error;
  const b = await body(req, noticeInput);
  if (b.error) return b.error;
  return privateJson({ sent: await publishNotice(g.db, g.viewer.profileId, b.data) });
}
