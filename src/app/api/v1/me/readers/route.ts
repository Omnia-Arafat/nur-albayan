import { body, guard, privateJson, problem } from "@/lib/api";
import { keepReader, keptReaders } from "@/modules/progress/claim";
import { localProfile } from "@/modules/progress/local";

/**
 * The readers a teacher's or an admin's account keeps from its devices: a device signing in brings in the ones it
 * lacks. A class student or a learner's own account keeps its one reader at /me/progress instead.
 */
export async function GET() {
  const g = await guard("reports.view");
  if (g.error) return g.error;
  return privateJson({ readers: await keptReaders(g.db, g.viewer.profileId) });
}

/** Keeps one reader of this device in the account, or saves its new progress there (safe to repeat). */
export async function POST(req: Request) {
  const g = await guard("reports.view");
  if (g.error) return g.error;
  const b = await body(req, localProfile);
  if (b.error) return b.error;
  const kept = await keepReader(g.db, g.viewer.profileId, b.data);
  if (!kept) return problem(409, "this reader is kept in another account");
  return privateJson(kept);
}
