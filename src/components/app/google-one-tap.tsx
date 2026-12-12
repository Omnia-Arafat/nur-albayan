"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { opening } from "@/components/app/opening";

/** The site's Google client id (public). Without it, One Tap stays off and the "Sign in with Google" button is all. */
const CLIENT = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const SCRIPT = "https://accounts.google.com/gsi/client";
/** The sign-in page: after a choice there the visitor goes on (to `next` or the dashboard); anywhere else they stay. */
const SIGN_IN = /^\/sign-in\/?$/;

type OneTap = {
  initialize: (o: Record<string, unknown>) => void;
  prompt: () => void;
  cancel: () => void;
};
type WithGoogle = Window & { google?: { accounts?: { id?: OneTap } } };

/** Google's script, loaded once for the whole visit. */
let loading: Promise<OneTap | null> | null = null;
const loadOneTap = () =>
  (loading ??= new Promise((done) => {
    const ready = () => done((window as WithGoogle).google?.accounts?.id ?? null);
    if ((window as WithGoogle).google?.accounts?.id) return ready();
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.onload = ready;
    s.onerror = () => {
      loading = null;
      done(null);
    };
    document.head.appendChild(s);
  }));

/** A random nonce, and the SHA-256 (hex) of it that Google signs into the token. */
async function makeNonce() {
  const raw = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const hex = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
  return { raw, hex };
}

/**
 * "Continue as …" with Google (One Tap) for a visitor who is not signed in, on every page. Google decides whether its
 * window shows (a Google account open in the browser, not dismissed lately). A choice signs in; on the sign-in page it
 * then opens the dashboard (or the page the visitor was headed to), elsewhere the page just refreshes. An account made
 * this way is a teacher's, like any new account. Renders nothing.
 */
export function GoogleOneTap() {
  const t = useT();
  const { locale } = useApp();
  const path = usePathname();
  const router = useRouter();
  const rest = path.replace(new RegExp(`^/${locale.code}`), "") || "/";
  const here = Boolean(CLIENT);
  const onSignIn = SIGN_IN.test(rest);
  const [offer, setOffer] = useState(false);

  // Only for a visitor not signed in, on a site where Google sign-in is on.
  useEffect(() => {
    if (!here) return;
    let live = true;
    void opening<{ viewer: unknown; methods?: { social?: string[] } }>("me", "/api/v1/me").then(
      (d) => live && setOffer(Boolean(d && !d.viewer && d.methods?.social?.includes("google"))),
    );
    return () => {
      live = false;
    };
  }, [here, path]);

  useEffect(() => {
    if (!here || !offer || !CLIENT) return;
    let gone = false;
    let tap: OneTap | null = null;
    void (async () => {
      const [api, nonce] = await Promise.all([loadOneTap(), makeNonce()]);
      if (gone || !api) return;
      tap = api;
      api.initialize({
        client_id: CLIENT,
        nonce: nonce.hex,
        context: "signin",
        locale: locale.code,
        cancel_on_tap_outside: true,
        use_fedcm_for_prompt: true,
        itp_support: true,
        callback: async ({ credential }: { credential?: string }) => {
          if (!credential) return;
          const r = await fetch("/api/v1/auth/google", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              credential,
              nonce: nonce.raw,
              locale: locale.code,
            }),
          }).catch(() => null);
          const d = r?.ok ? ((await r.json()) as { roleKey: string | null }) : null;
          if (!d) return announce(t("account.googleFailed"));
          // On the sign-in page, go where the visitor was headed (a same-site path) or to the dashboard; elsewhere stay put.
          const next = onSignIn ? new URLSearchParams(window.location.search).get("next") : null;
          if (onSignIn)
            router.push(
              next?.startsWith("/") && !next.startsWith("//")
                ? next
                : t.href(d.roleKey === "admin" ? "/admin" : d.roleKey === "teacher" ? "/teacher" : "/profile"),
            );
          router.refresh();
        },
      });
      api.prompt();
    })();
    return () => {
      gone = true;
      tap?.cancel();
    };
    // The texts and the router do not change what is offered.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [here, offer, locale.code, onSignIn]);

  return null;
}
