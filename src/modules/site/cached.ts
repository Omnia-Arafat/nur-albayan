import "server-only";

import { revalidateTag, unstable_cache } from "next/cache";

import { getDb } from "@/db/client";
import { getCatalog } from "@/modules/catalog/service";
import { getLesson, listLessons } from "@/modules/content/service";
import { getLocales, getMessages } from "@/modules/i18n/service";
import { settingsAt } from "@/modules/settings/service";
import { getTheme, seededTokens, tokenValues } from "@/modules/theme/service";

import { siteStamp, stampSite } from "./stamp";

/**
 * What every visitor sees alike (the book, the texts, the registries, the theme and the site's settings), read
 * from the database once and kept, instead of on every page. Supabase's pooler has few connections for all
 * the server instances together, so a page that asks the database nothing per visitor keeps them free.
 *
 * Kept under one tag: an administrator's change (settings, texts, games, badges, colours, words) clears it at once,
 * also across a restart (see stamp.ts). So it can be kept long, which matters: Supabase's free plan sends out 5 GB a
 * month, and reading all this every few minutes used most of it. Anything changed outside the site shows within
 * REFRESH seconds. The deployment is part of each key, so a new deploy starts afresh and never reads what an older
 * one stored in another shape.
 */
export const SITE_TAG = "site";
const REFRESH = 6 * 3600;
const build = process.env.NB_BUILD_ID ?? "local";

export const kept =
  <A extends unknown[], R>(name: string, fn: (...args: A) => Promise<R>) =>
  (...args: A): Promise<R> =>
    unstable_cache(fn, ["nb", build, siteStamp(), name], { tags: [SITE_TAG], revalidate: REFRESH })(...args);

/** The same for the book itself: no page of the site edits it, so an administrator's change does not clear it. */
const keptBook =
  <A extends unknown[], R>(name: string, fn: (...args: A) => Promise<R>) =>
  (...args: A): Promise<R> =>
    unstable_cache(fn, ["nb", build, name], { revalidate: REFRESH })(...args);

export const cachedLocales = kept("locales", async () => getLocales(await getDb()));
export const cachedMessages = kept("messages", async (locale: string) => getMessages(await getDb(), locale));
export const cachedCatalog = kept("catalog", async (locale: string) => getCatalog(await getDb(), locale));
export const cachedLessons = keptBook("lessons", async (locale: string) => listLessons(await getDb(), locale));
export const cachedLesson = keptBook("lesson", async (page: number, locale: string) =>
  getLesson(await getDb(), page, locale),
);
export const cachedTheme = kept("theme", async () => getTheme(await getDb()));
/** The theme's token values as pairs (a Map does not survive being kept). */
export const cachedTokens = kept("tokens", async () => [...(await tokenValues(await getDb())).entries()]);
/**
 * The theme's colours for the install icons and manifest, which browsers fetch on their own and must never fail:
 * the shipped ones when the database is busy or unreachable.
 */
export async function brandTokenValues(): Promise<Map<string, string>> {
  const tokens = await cachedTokens().catch(() => []);
  return tokens.length ? new Map(tokens) : seededTokens();
}
/** The platform's settings with their definitions, as settingsAt gives them. */
export const cachedPlatformSettings = kept("platform-settings", async () =>
  settingsAt(await getDb(), "platform", null),
);

/** After an administrator's change to anything kept above: the next visit reads it fresh. */
export const siteChanged = () => {
  stampSite();
  revalidateTag(SITE_TAG, { expire: 0 });
};
