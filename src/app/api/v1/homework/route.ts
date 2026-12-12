import { body, guard, privateJson } from "@/lib/api";
import { createHomework, homeworkOf } from "@/modules/homework/service";
import { homeworkInput } from "@/modules/homework/shared";

/** The signed-in teacher's homework links, newest first. */
export async function GET() {
  const g = await guard("classrooms.manage");
  if (g.error) return g.error;
  return privateJson({ homework: await homeworkOf(g.db, g.viewer.profileId) });
}

/** Sets one page as homework for one learner and returns its link's token. */
export async function POST(req: Request) {
  const g = await guard("classrooms.manage");
  if (g.error) return g.error;
  const b = await body(req, homeworkInput);
  if (b.error) return b.error;
  return privateJson(await createHomework(g.db, g.viewer.profileId, b.data), 201);
}
