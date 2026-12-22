import "server-only";

import { revalidateTag, unstable_cache } from "next/cache";

import { getDb } from "@/db/client";
import { getCatalog } from "@/modules/catalog/service";
import { getLesson, listLessons } from "@/modules/content/service";
import { getLocales, getMessages } from "@/modules/i18n/service";
import { settingsAt } from "@/modules/settings/service";
import { getTheme, tokenValues } from "@/modules/theme/service";

/**
 * What every visitor sees alike (the book, the texts, the registries, the theme and the site's settings), read
 * from the database once and kept, instead of on every page. Supabase's pooler has few connections for all
 * the server instances together, so a page that asks the database nothing per visitor keeps them free.
 *
 * Kept under one tag: an administrator's change (settings, texts, games, badges, colours, words) clears it at
 * once; anything changed outside the site shows within REFRESH seconds. The clearing is remembered by the running
 * server only, so after a restart (Hostinger stops an idle server) an entry not read since the change can come back
 * until REFRESH: hence short. The book itself is not edited on the site, only imported, and is the largest part, so
 * it is kept for BOOK_REFRESH. The deployment is part of each key, so a new deploy starts afresh and never reads
 * what an older one stored in another shape.
 */
export const SITE_TAG = "site";
const REFRESH = 300;
const BOOK_REFRESH = 3600;
const build = process.env.NB_BUILD_ID ?? "local";

export const kept = <A extends unknown[], R>(name: string, fn: (...args: A) => Promise<R>, revalidate = REFRESH) =>
  unstable_cache(fn, ["nb", build, name], { tags: [SITE_TAG], revalidate });

export const cachedLocales = kept("locales", async () => getLocales(await getDb()));
export const cachedMessages = kept("messages", async (locale: string) => getMessages(await getDb(), locale));
export const cachedCatalog = kept("catalog", async (locale: string) => getCatalog(await getDb(), locale));
export const cachedLessons = kept(
  "lessons",
  async (locale: string) => listLessons(await getDb(), locale),
  BOOK_REFRESH,
);
export const cachedLesson = kept(
  "lesson",
  async (page: number, locale: string) => getLesson(await getDb(), page, locale),
  BOOK_REFRESH,
);
export const cachedTheme = kept("theme", async () => getTheme(await getDb()));
/** The theme's token values as pairs (a Map does not survive being kept). */
export const cachedTokens = kept("tokens", async () => [...(await tokenValues(await getDb())).entries()]);
/** The platform's settings with their definitions, as settingsAt gives them. */
export const cachedPlatformSettings = kept("platform-settings", async () =>
  settingsAt(await getDb(), "platform", null),
);

/** After an administrator's change to anything kept above: the next visit reads it fresh. */
export const siteChanged = () => revalidateTag(SITE_TAG, { expire: 0 });
