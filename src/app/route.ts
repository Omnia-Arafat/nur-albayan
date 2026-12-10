import { getDb } from "@/db/client";
import { getLocales } from "@/modules/i18n/service";

/** "/" opens the app in the language the visitor last used (the nb-locale cookie), else the default locale. */
export async function GET(req: Request) {
  const all = await getLocales(await getDb());
  const kept = /(?:^|;\s*)nb-locale=([^;]+)/.exec(req.headers.get("cookie") ?? "")?.[1];
  const code = all.find((l) => l.code === kept)?.code ?? all.find((l) => l.isDefault)?.code ?? all[0]?.code;
  return Response.redirect(new URL(`/${code}`, req.url), 307);
}
