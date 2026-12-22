"use client";

import { initialOf } from "@/lib/initial";
import { Brand } from "@/components/app/header";
import { PageHead } from "@/components/book/parts";
import Link from "@/components/app/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { type Methods, SignInForm, StudentSignIn } from "@/components/app/account";
import { useT } from "@/components/app/app-data";

/** Staff sign-in. On the local database it lists the sample accounts; with Supabase it offers email (password or link) and any social providers. */
export function SignIn({
  local,
  methods,
  people,
  denied,
  failed,
  asStudent,
  next,
}: {
  asStudent: boolean;
  local: boolean;
  methods: Methods;
  failed: boolean;
  people: { id: string; name: string; roleKey: string }[];
  denied: boolean;
  /** Where the visitor was going when a section closed to visitors sent them here; they go back after signing in. */
  next?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [who, setWho] = useState<"account" | "student">(asStudent && methods.student ? "student" : "account");
  const go = async (p: (typeof people)[number]) => {
    setBusy(p.id);
    const r = await fetch("/api/v1/auth/local", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profileId: p.id }),
    });
    setBusy(null);
    if (r.ok) {
      router.push(next ?? t.href(p.roleKey === "admin" ? "/admin" : "/teacher"));
      router.refresh();
    }
  };
  return (
    <main className="nb-page nb-narrow nb-sign-in">
      <Brand href="/" className="nb-self-start" />
      <PageHead
        title={t("signIn.heading")}
        intro={who === "account" && !(next && !denied) ? t("signIn.lead") : undefined}
      >
        {next && !denied && (
          <p className="nb-band nb-m0" role="status">
            {t("signIn.needed")}
          </p>
        )}
        {denied && <p className="nb-band nb-band-danger nb-m0">{t("signIn.denied")}</p>}
        {failed && <p className="nb-band nb-band-danger nb-m0">{t("account.failed")}</p>}
        {who === "student" ? (
          <StudentSignIn
            onSignedIn={() => {
              router.push(next ?? t.href("/profile"));
              router.refresh();
            }}
          />
        ) : (
          <SignInForm
            methods={methods}
            next={next ?? t.href("/teacher")}
            onSignedIn={() => {
              router.push(next ?? t.href("/teacher"));
              router.refresh();
            }}
          />
        )}
        {who === "account" && local ? (
          <>
            <p className="nb-muted nb-m0">{t("signIn.local")}</p>
            <div className="nb-people">
              {people.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="nb-person nb-tr-press"
                  disabled={busy !== null}
                  aria-label={t("signIn.as", { name: p.name })}
                  onClick={() => go(p)}
                >
                  <span className="nb-big-avatar nb-staff-avatar" aria-hidden="true">
                    <span className="nb-avatar-letter">{initialOf(p.name)}</span>
                  </span>
                  <b dir="auto">{p.name}</b>
                  <span className="nb-muted">{t(p.roleKey === "admin" ? "staff.admin" : "staff.teacher")}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          who === "account" && !methods.email && <p className="nb-muted nb-m0">{t("signIn.soon")}</p>
        )}
        {/* A student's own sign-in is not offered for now (teachers read with their students); a link with
            ?as=student still opens it, and from there the way back. */}
        {methods.student && who === "student" && (
          <button type="button" className="nb-btn nb-btn-quiet nb-self-start" onClick={() => setWho("account")}>
            {t("signIn.who.toAccount")}
          </button>
        )}
        <Link href={t.href("/cards")} className="nb-btn nb-btn-quiet nb-self-start">
          {t("signIn.toIndex")}
        </Link>
      </PageHead>
    </main>
  );
}
