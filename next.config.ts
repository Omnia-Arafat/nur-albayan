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

const nextConfig: NextConfig = {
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
