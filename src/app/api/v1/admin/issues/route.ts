import { guard, privateJson } from "@/lib/api";
import { listIssues } from "@/modules/issues/service";

export async function GET() {
  const g = await guard("issues.manage");
  if (g.error) return g.error;
  return privateJson(await listIssues(g.db));
}
