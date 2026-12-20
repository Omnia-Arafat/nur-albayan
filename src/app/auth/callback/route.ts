import { getDb } from "@/db/client";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";
import { ensureAccount } from "@/modules/auth/account";
import { goTo, safePath } from "@/modules/auth/redirect";
import { getLocales } from "@/modules/i18n/service";

/** Where emailed links and providers such as Google land: turns the code into a session and creates the profile on first sign-in. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const db = await getDb();
  const locales = await getLocales(db);
  const asked = url.searchParams.get("locale");
  const locale =
    locales.find((l) => l.code === asked)?.code ?? locales.find((l) => l.isDefault)?.code ?? locales[0]?.code ?? "en";
  const safeNext = safePath(url.searchParams.get("next")) ?? `/${locale}/cards`;
  const code = url.searchParams.get("code");
  if (!supabaseConfigured() || !code) return goTo(`/${locale}/sign-in?failed=1`);
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return goTo(`/${locale}/sign-in?failed=1`);
  await ensureAccount(db, data.user, locale);
  return goTo(safeNext);
}
