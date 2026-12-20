import { goTo } from "@/modules/auth/redirect";
import { fromBrowser } from "@/modules/i18n/browser";
import { cachedLocales, cachedPlatformSettings } from "@/modules/site/cached";

/**
 * "/" opens the app in the language the visitor last used (the nb-locale cookie). A first visit gets the default
 * locale, or, when the administrator chose "the visitor's device" (site.localeMode), the first language their
 * browser asks for that the site has.
 */
export async function GET(req: Request) {
  const all = await cachedLocales();
  const kept = /(?:^|;\s*)nb-locale=([^;]+)/.exec(req.headers.get("cookie") ?? "")?.[1];
  let code = all.find((l) => l.code === kept)?.code;
  if (!code) {
    const mode = (await cachedPlatformSettings()).find((r) => r.key === "site.localeMode");
    if (mode?.value === "device") code = fromBrowser(req.headers.get("accept-language") ?? "", all);
  }
  code ??= all.find((l) => l.isDefault)?.code ?? all[0]?.code;
  return goTo(`/${code}`);
}
