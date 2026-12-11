import { body, guard, privateJson } from "@/lib/api";
import { getCard, setCard } from "@/modules/teachers/service";
import { teacherCardInput } from "@/modules/teachers/shared";

/** What the teacher has told about their teaching (every answer optional). */
export async function GET() {
  const g = await guard("classrooms.manage");
  if (g.error) return g.error;
  return privateJson(await getCard(g.db, g.viewer.profileId));
}

export async function PUT(req: Request) {
  const g = await guard("classrooms.manage");
  if (g.error) return g.error;
  const b = await body(req, teacherCardInput);
  if (b.error) return b.error;
  await setCard(g.db, g.viewer.profileId, b.data);
  return privateJson({ ok: true });
}
