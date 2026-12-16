import { after } from "next/server";

import { body, guard, privateJson, problem } from "@/lib/api";
import { purgeAudio } from "@/modules/homework/audio";
import { audioEnabled } from "@/modules/homework/audio-store";
import { createHomework, homeworkOf } from "@/modules/homework/service";
import { homeworkInput } from "@/modules/homework/shared";

/** The signed-in teacher's homework links, newest first. */
export async function GET() {
  const g = await guard("classrooms.manage");
  if (g.error) return g.error;
  return privateJson({ homework: await homeworkOf(g.db, g.viewer.profileId), audio: audioEnabled() });
}

/** Sets one page as homework for one learner and returns its link's token. */
export async function POST(req: Request) {
  const g = await guard("classrooms.manage");
  if (g.error) return g.error;
  const b = await body(req, homeworkInput);
  if (b.error) return b.error;
  if (b.data.audioMode !== "none" && !audioEnabled()) return problem(409, "Recording is not set up");
  // A new homework is a good moment to delete a few recordings that are past their days.
  after(() => purgeAudio(g.db).catch(() => 0));
  return privateJson(await createHomework(g.db, g.viewer.profileId, b.data), 201);
}
