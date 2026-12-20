/**
 * Paths on this site only, so a sign-in link or provider can't send anyone elsewhere. Control characters are
 * refused too: a URL parser drops tabs and line breaks, so "/<tab>/evil.example" would become "//evil.example".
 */
export const safePath = (next: string | null | undefined) =>
  next?.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") && !/[\u0000-\u001f\u007f]/.test(next)
    ? next
    : undefined;

/**
 * A redirect to a path on this site, with a relative Location: behind a host's proxy (Hostinger runs `next start`),
 * the request's own URL names the local server (http://localhost:PORT), not the address the visitor used.
 */
export const goTo = (path: string, status = 307) => new Response(null, { status, headers: { location: path } });

/**
 * The site's public address: NEXT_PUBLIC_SITE_URL, else what the host's proxy says the visitor asked for, else the
 * request's own URL (right on Vercel and in development).
 */
export function publicOrigin(req: Request) {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  return host ? `${proto || "https"}://${host}` : new URL(req.url).origin;
}

/** Where Supabase sends people back after an emailed link or a provider such as Google. */
export function callbackUrl(req: Request, locale: string, next?: string) {
  const site = publicOrigin(req);
  const back = new URL("/auth/callback", site);
  back.searchParams.set("locale", locale);
  const path = safePath(next);
  if (path) back.searchParams.set("next", path);
  return back.toString();
}

/** Social sign-in providers switched on for this site (AUTH_PROVIDERS, comma separated, e.g. "google"). */
export const SOCIAL = ["google"] as const;
export type Social = (typeof SOCIAL)[number];
export const socialProviders = (): Social[] =>
  (process.env.AUTH_PROVIDERS ?? "")
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter((p): p is Social => (SOCIAL as readonly string[]).includes(p));
