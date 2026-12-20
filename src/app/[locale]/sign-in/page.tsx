import { inArray } from "drizzle-orm";

import { SignIn } from "@/components/staff/sign-in";
import { getDb } from "@/db/client";
import * as s from "@/db/schema";
import { supabaseConfigured } from "@/lib/supabase/server";
import { safePath, socialProviders } from "@/modules/auth/redirect";
import { studentSignInReady } from "@/modules/auth/student-session";
import { classesAllowed } from "@/modules/classroom/service";
import { localSignIn } from "@/modules/auth/viewer";
import { titled } from "@/modules/i18n/title";

export const generateMetadata = titled("signIn.title");

export default async function Page({ searchParams }: PageProps<"/[locale]/sign-in">) {
  const { denied, failed, as, next } = await searchParams;
  const local = localSignIn();
  const db = await getDb();
  const people = local
    ? await db
        .select({ id: s.profiles.id, name: s.profiles.displayName, roleKey: s.profiles.roleKey })
        .from(s.profiles)
        .where(inArray(s.profiles.roleKey, ["admin", "teacher"]))
    : [];
  return (
    <SignIn
      local={local}
      methods={{
        email: supabaseConfigured(),
        local,
        social: supabaseConfigured() ? socialProviders() : [],
        student: studentSignInReady() && (await classesAllowed(db)),
      }}
      asStudent={as === "student"}
      people={people}
      denied={Boolean(denied)}
      failed={Boolean(failed)}
      next={safePath(typeof next === "string" ? next : undefined)}
    />
  );
}
