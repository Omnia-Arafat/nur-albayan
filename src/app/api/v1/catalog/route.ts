import { json, localeFrom, problem } from "@/lib/api";
import { cachedCatalog } from "@/modules/site/cached";

export async function GET(req: Request) {
  const { locale } = await localeFrom(req);
  if (!locale) return problem(404, "Unknown locale");
  return json(await cachedCatalog(locale));
}
