import type { NextConfig } from "next";

/**
 * Security headers on every response. No Content-Security-Policy yet: the page runs inline boot scripts
 * (theme and book font) and Google's sign-in script, so a policy needs its own careful pass.
 * Frames: SAMEORIGIN, so only the site itself may show its pages in a frame.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Nothing here uses the camera or location; the microphone only on the site itself (recorded homework).
  // Fullscreen (the teaching tools) is left alone.
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=()" },
];

/**
 * One id per build, written into the server code: what the server keeps (src/modules/site/cached.ts) is keyed by
 * it, so a new deploy never reads what an older build stored in another shape. A host that keeps .next/cache
 * between builds (Hostinger) needs this as much as Vercel.
 */
const buildId = process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now());

const nextConfig: NextConfig = {
  env: { NB_BUILD_ID: buildId },
  // PGlite (the local database) ships WebAssembly and must load from node_modules, not the bundle.
  serverExternalPackages: ["@electric-sql/pglite"],
  // The guide page reads its Markdown from seed/guide at request time.
  outputFileTracingIncludes: { "/[locale]/guide": ["./seed/guide/**"] },
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
