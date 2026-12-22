import type { NextConfig } from "next";

// With its extension: where Next has no native compiler (Hostinger), Node itself loads this file and needs it.
import {
  CARD_AUDIO_DIR,
  CARD_AUDIO_PATH,
  manifestText,
  scanCardAudio,
} from "./src/modules/content/card-audio-files.ts";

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

/**
 * The cards that have a recording (public/card-audio, one MP3 named by the card's id), as "id:hash" pairs written into
 * the server code, so no request reads the folder; a new file shows after the next build. Read by one server module
 * only (src/modules/content/card-audio.ts), so it stays out of the browser's code.
 */
const cardAudio = manifestText(scanCardAudio(`${process.cwd()}/${CARD_AUDIO_DIR}`).recorded);

/** The site's one address (https://example.com), when it is a bare domain that a "www." twin can stand beside. */
const site = URL.parse(process.env.NEXT_PUBLIC_SITE_URL ?? "");
const main = site && !site.hostname.startsWith("www.") ? site : null;

const nextConfig: NextConfig = {
  env: { NB_BUILD_ID: buildId, NB_CARD_AUDIO: cardAudio },
  // PGlite (the local database) ships WebAssembly and must load from node_modules, not the bundle.
  serverExternalPackages: ["@electric-sql/pglite"],
  // The guide page reads its Markdown from seed/guide at request time.
  outputFileTracingIncludes: { "/[locale]/guide": ["./seed/guide/**"] },
  poweredByHeader: false,
  // Versions are updated on purpose: no reminders that stop a build or write instructions into AGENTS.md.
  experimental: { agentUpgrade: false },
  /**
   * Browser files get names without brackets. webpack names them after their route, "app/[locale]/(learn)/layout",
   * and Hostinger's front servers can pass "(" on as "%28", which Next answers with "not found": the page then
   * cannot load. Only the webpack build (Hostinger) is touched; Turbopack's names have no brackets.
   */
  webpack(config, { dev, isServer }) {
    if (!dev && !isServer)
      config.output.filename = ({ chunk }: { chunk?: { name?: string } }) =>
        `static/chunks/${(chunk?.name ?? "chunk").replace(/[()[\]]/g, "_")}-[contenthash].js`;
    return config;
  },
  // Says that a webpack setting beside Turbopack (dev, and the plain build) is meant.
  turbopack: {},
  // "www." goes to the main address: sign-in works on one address only, and Hostinger runs each as its own process.
  async redirects() {
    if (!main) return [];
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: `www.${main.hostname.replaceAll(".", "\\.")}` }],
        destination: `${main.origin}/:path*`,
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // A recording's address carries a hash of the file (?v=), so a re-recorded card is a new address.
      // Kept a day, not for good: the header also goes on a "not found", which must not outlive a deploy.
      {
        source: `${CARD_AUDIO_PATH}/:file`,
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
    ];
  },
};

export default nextConfig;
