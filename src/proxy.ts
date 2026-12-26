import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { createLimiter, kindOf } from "@/lib/rate-limit";
import { PATH_HEADER } from "@/modules/auth/guest-gate-path";

import arSeed from "../seed/ui-messages/ar.json";
import enSeed from "../seed/ui-messages/en.json";

const limiter = createLimiter();
const KEY = "error.rateLimited";
const tooMany = `${(arSeed.app as Record<string, string>)[KEY]}\n${(enSeed.app as Record<string, string>)[KEY]}\n`;

/** Where a signed-in person can be, so the Supabase session is kept fresh there (staff areas, profile, sign-in, API). */
const SESSION = /^\/(?:[^/]+\/(?:teacher|admin)(?:\/|$)|[^/]+\/(?:profile|sign-in)$|api\/v1\/)/;
/**
 * The admin's pages and API, read from the decoded path as Next's router reads it: only there is Supabase asked whether
 * the session still stands. Everywhere else the session is checked by its signature.
 */
const ADMIN = /^\/(?:[^/]+\/admin(?:\/|$)|api\/v1\/admin(?:\/|$))/;

/**
 * Two jobs before a page or an API call runs:
 * - Slows scrapers down: a request with no User-Agent at all is refused, and each client IP gets a generous number
 *   of requests a minute (see `LIMITS`), after which it is told to wait (429 with Retry-After). Search engines and
 *   every other browser are treated alike; nothing is blocked by its User-Agent's name.
 * - Keeps a Supabase session fresh: when the access token has expired, the refreshed cookies are written here,
 *   because pages (Server Components) can read cookies but not set them. Does nothing until Supabase is configured.
 */

/**
 * The visitor's address, as the host's front proxy passes it on (Vercel sets x-real-ip; elsewhere the first
 * x-forwarded-for entry). Only counts requests for the rate limit: a forged header can dodge the limit, not reach
 * anything, and the limiter keeps a bounded number of keys.
 */
function clientIp(headers: Headers) {
  return headers.get("x-real-ip")?.trim() || headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/** The path as Next's router reads it: "/%61pi/…" reaches the API too, so it is checked and counted as the API. */
function plainPath(raw: string) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const plain = plainPath(path);
  if (!request.headers.get("user-agent")) return new NextResponse(null, { status: 403 });
  const client = clientIp(request.headers);
  const verdict = limiter.hit(client, kindOf(plain));
  if (!verdict.ok)
    return new NextResponse(tooMany, {
      status: 429,
      headers: {
        "retry-after": String(verdict.retryAfter),
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      },
    });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // The page's own path, so a section closed to visitors can send them to sign in and then back here. Always
  // overwritten, so a client can't send its own.
  request.headers.set(PATH_HEADER, path + request.nextUrl.search);
  let response = NextResponse.next({ request });
  if (!url || !key || !SESSION.test(plain) || !request.cookies.getAll().some((c) => c.name.startsWith("sb-")))
    return response;
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // The session's signature is checked here with the project's public key, which costs no call to Supabase, and an
  // expired one is still refreshed. A session ended elsewhere (signed out on another device) then holds until its token
  // expires, an hour at most; a disabled account is shut out at once anyway (getViewer reads its status each request).
  // The admin's pages and API alone ask Supabase, so a session ended elsewhere is caught there at once.
  if (ADMIN.test(plain)) await supabase.auth.getUser();
  else await supabase.auth.getClaims();
  return response;
}

export const config = {
  // Pages and the API; never the build's own files, pictures, fonts or other files with an extension.
  matcher: [
    "/((?!_next/|book-pages/|brand/|characters/|fonts/|nur-bayan/|app-icon|favicon|sw\\.js|.*\\.[a-z0-9]+$).*)",
  ],
};
