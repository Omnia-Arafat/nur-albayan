import { json } from "@/lib/api";
import { cachedLocales } from "@/modules/site/cached";

export async function GET() {
  return json({ locales: await cachedLocales() });
}
