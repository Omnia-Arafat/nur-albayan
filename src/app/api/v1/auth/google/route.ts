import { z } from "zod";

import { getDb } from "@/db/client";
import { body, privateJson, problem } from "@/lib/api";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";
import { ensureAccount } from "@/modules/auth/account";
import { socialProviders } from "@/modules/auth/redirect";

const input = z.object({
  /** The ID token Google One Tap hands the page. */
  credential: z.string().min(20).max(8000),
  /** The nonce the page made; Google signed its SHA-256 into the token. */
  nonce: z.string().min(16).max(200),
  locale: z.string().max(10),
});

/**
 * Google One Tap: the page sends the token Google gave it, Supabase checks it and sets the session cookies, and the
 * account is made on first use (a teacher, like any new account). Answers with the role, so the page can open the
 * dashboard.
 */
export async function POST(req: Request) {
  if (!supabaseConfigured() || !socialProviders().includes("google"))
    return problem(503, "Google sign-in is not set up");
  const b = await body(req, input);
  if (b.error) return b.error;
  const { data, error } = await (
    await supabaseServer()
  ).auth.signInWithIdToken({ provider: "google", token: b.data.credential, nonce: b.data.nonce });
  if (error || !data.user) return problem(401, error?.message ?? "Google sign-in failed");
  const account = await ensureAccount(await getDb(), data.user, b.data.locale);
  return privateJson({ ok: true, roleKey: account?.roleKey ?? null });
}
