import type { MetadataRoute } from "next";

import { connection } from "next/server";

import { brandTokenValues, cachedLocales, cachedMessages } from "@/modules/site/cached";

/** The install manifest, in the default locale, with the theme's paper and ink colours. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  // Made per request from what is kept: a copy made at build would not see an administrator's change after a restart.
  await connection();
  const locales = await cachedLocales();
  const def = locales.find((l) => l.isDefault) ?? locales[0];
  const [messages, tokens] = await Promise.all([cachedMessages(def.code), brandTokenValues()]);
  const name = messages.app?.["brand.name"] ?? "";
  return {
    name,
    short_name: name,
    description: messages.app?.["brand.tagline"],
    lang: def.code,
    dir: def.dir,
    start_url: `/${def.code}`,
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: tokens.get("color.paper"),
    theme_color: tokens.get("color.paper"),
    icons: [
      { src: "/app-icon/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app-icon/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app-icon/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
