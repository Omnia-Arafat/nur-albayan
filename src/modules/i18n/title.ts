import "server-only";

import type { Metadata } from "next";

import { getDb } from "@/db/client";

import { fill, getLocales, getMessages } from "./service";

type Vars = Record<string, string | number>;

/**
 * A page's own title (the root layout adds the site's name). Screen readers announce it when the page opens,
 * and Next's route announcer reads it after each move between pages, so every page needs a different one.
 * Numbers are written in the locale's digits, as the page itself shows them.
 */
export async function pageTitle(locale: string, key: string, vars: Vars = {}, more?: string): Promise<Metadata> {
  const db = await getDb();
  const [messages, locales] = await Promise.all([getMessages(db, locale), getLocales(db)]);
  const system = locales.find((l) => l.code === locale)?.numberingSystem ?? "latn";
  const nf = new Intl.NumberFormat(`${locale}-u-nu-${system}`, { useGrouping: false });
  const v = Object.fromEntries(Object.entries(vars).map(([k, x]) => [k, typeof x === "number" ? nf.format(x) : x]));
  const text = fill(messages.app?.[key] ?? key, v);
  return { title: more ? `${text} · ${more}` : text };
}

/** generateMetadata for a page whose title is one text. */
export const titled =
  (key: string) =>
  async ({ params }: { params: Promise<{ locale: string }> }) =>
    pageTitle((await params).locale, key);
