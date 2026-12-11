import "server-only";

import { eq } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";

/** Emails that become admins on their first sign-in, once confirmed (ADMIN_EMAILS, comma separated). Everyone else starts as a teacher. */
const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

const nameOf = (meta?: Record<string, unknown>) => {
  const name = meta?.full_name ?? meta?.name;
  return typeof name === "string" && name.trim() ? name.trim().slice(0, 80) : undefined;
};

/**
 * The profile row for a Supabase user, created on first sign-in. The site is made for teachers: whoever makes an
 * account is a teacher at once (children learn without one, or sign in with their class code). Accounts made
 * before keep their role; the admin changes roles on the people page.
 */
export async function ensureAccount(
  db: Db,
  user: {
    id: string;
    email?: string | null;
    email_confirmed_at?: string | null;
    user_metadata?: Record<string, unknown>;
  },
  locale: string,
) {
  const [found] = await db.select().from(s.profiles).where(eq(s.profiles.id, user.id));
  if (found) return found;
  const email = (user.email ?? "").toLowerCase();
  const [made] = await db
    .insert(s.profiles)
    .values({
      id: user.id,
      // Google and other providers give a name; an email-only account starts with the part before the @.
      displayName: nameOf(user.user_metadata) ?? (email.split("@")[0] || "reader"),
      locale,
      // Admin only for an address its owner has confirmed (a Google sign-in comes confirmed), so a sign-up
      // with someone else's address in ADMIN_EMAILS never gets the admin role.
      roleKey: user.email_confirmed_at && adminEmails().includes(email) ? "admin" : "teacher",
    })
    .onConflictDoNothing()
    .returning();
  return made ?? (await db.select().from(s.profiles).where(eq(s.profiles.id, user.id)))[0];
}
