import { and, eq, isNull } from "drizzle-orm";

import { getDb } from "@/db/client";
import * as s from "@/db/schema";
import { fromBrowser } from "@/modules/i18n/browser";
import { getLocales } from "@/modules/i18n/service";

/**
 * "/" opens the app in the language the visitor last used (the nb-locale cookie). A first visit gets the default
 * locale, or, when the administrator chose "the visitor's device" (site.localeMode), the first language their
 * browser asks for that the site has.
 */
export async function GET(req: Request) {
  const db = await getDb();
  const all = await getLocales(db);
  const kept = /(?:^|;\s*)nb-locale=([^;]+)/.exec(req.headers.get("cookie") ?? "")?.[1];
  let code = all.find((l) => l.code === kept)?.code;
  if (!code) {
    const [mode] = await db
      .select({ value: s.settings.value })
      .from(s.settings)
      .where(and(eq(s.settings.scope, "platform"), isNull(s.settings.scopeId), eq(s.settings.key, "site.localeMode")));
    if (mode?.value === "device") code = fromBrowser(req.headers.get("accept-language") ?? "", all);
  }
  code ??= all.find((l) => l.isDefault)?.code ?? all[0]?.code;
  return Response.redirect(new URL(`/${code}`, req.url), 307);
}
