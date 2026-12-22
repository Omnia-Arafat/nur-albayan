import { asc, eq, inArray } from "drizzle-orm";

import type { Db } from "@/db/client";
import { locales, uiMessages } from "@/db/schema";

import arSeed from "../../../seed/ui-messages/ar.json";
import enSeed from "../../../seed/ui-messages/en.json";

/** The texts the app ships with: a key the database does not have (yet) still shows its text, not the raw key. */
const SHIPPED: Record<string, Messages> = { ar: arSeed, en: enSeed };

/** The shipped text for a key in a locale, if the app ships one. */
export const shippedText = (namespace: string, key: string, locale: string): string | undefined =>
  SHIPPED[locale]?.[namespace]?.[key];

/** Every shipped text, as [namespace, key, locale, value]. */
export const shippedTexts = (): [string, string, string, string][] =>
  Object.entries(SHIPPED).flatMap(([locale, nss]) =>
    Object.entries(nss).flatMap(([ns, keys]) =>
      Object.entries(keys).map(([k, v]) => [ns, k, locale, v] as [string, string, string, string]),
    ),
  );

export type Locale = typeof locales.$inferSelect;
export type Messages = Record<string, Record<string, string>>;

export async function getLocales(db: Db): Promise<Locale[]> {
  return db.select().from(locales).where(eq(locales.enabled, true)).orderBy(asc(locales.position));
}

/**
 * The locale's UI strings by namespace, falling back key by key to the default locale. The database (edited in
 * the admin texts) wins over the shipped seed, which fills any key the database does not have yet.
 */
export async function getMessages(db: Db, locale: string): Promise<Messages> {
  const all = await getLocales(db);
  const fallback = all.find((l) => l.isDefault)?.code ?? all[0]?.code;
  const rows = await db
    .select({
      namespace: uiMessages.namespace,
      key: uiMessages.key,
      locale: uiMessages.locale,
      value: uiMessages.value,
    })
    .from(uiMessages)
    .where(inArray(uiMessages.locale, [...new Set([fallback, locale])].filter(Boolean)));
  const out: Messages = {};
  for (const code of [fallback, locale]) {
    for (const [ns, keys] of Object.entries(SHIPPED[code] ?? {})) Object.assign((out[ns] ??= {}), keys);
    for (const r of rows.filter((x) => x.locale === code)) (out[r.namespace] ??= {})[r.key] = r.value;
  }
  return out;
}

/** "{name}" placeholders filled from vars. */
export const fill = (template: string, vars: Record<string, string | number> = {}) =>
  template.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
