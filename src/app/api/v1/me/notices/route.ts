import { guard, privateJson } from "@/lib/api";
import { myNotices } from "@/modules/teachers/service";

/** The admin's messages to this teacher, newest first, in the language asked for (?locale=). */
export async function GET(req: Request) {
  const g = await guard("classrooms.manage");
  if (g.error) return g.error;
  const locale = new URL(req.url).searchParams.get("locale") ?? "ar";
  return privateJson(await myNotices(g.db, g.viewer.profileId, locale));
}
