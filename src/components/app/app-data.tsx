"use client";

import { createContext, useContext, useEffect, useMemo } from "react";

import type { Catalog } from "@/modules/catalog/service";
import { effectiveScore } from "@/modules/scoring/engine";
import type { LessonListItem } from "@/modules/content/service";
import { fill, type Locale, type Messages } from "@/modules/i18n/service";

export type AppData = {
  locale: Locale;
  locales: Locale[];
  messages: Messages;
  catalog: Catalog;
  lessons: LessonListItem[];
  feedback: { kind: string; text: string; weight: number }[];
};

const Ctx = createContext<AppData | null>(null);

/** The cookie "/" reads to open the site in the language the visitor last used. */
export const LOCALE_COOKIE = "nb-locale";

export function AppDataProvider({ value, children }: { value: AppData; children: React.ReactNode }) {
  const code = value.locale.code;
  useEffect(() => {
    document.cookie = `${LOCALE_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
  }, [code]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppDataProvider");
  return v;
}

/**
 * t("nav.games"), t("lesson.cardOf", { n, total }); numbers are written in the locale's digits, and a count `n` of
 * one or two picks the key.one / key.two wording where there is one.
 */
export function useT() {
  const { messages, locale } = useApp();
  return useMemo(() => {
    const nf = new Intl.NumberFormat(`${locale.code}-u-nu-${locale.numberingSystem}`);
    const num = (n: number) => nf.format(n);
    const pf = new Intl.NumberFormat(`${locale.code}-u-nu-${locale.numberingSystem}`, { style: "percent" });
    const pct = (x: number) => pf.format(x);
    // A value written the other way round (an Arabic page title in an English sentence, a Latin name in an Arabic
    // one) is wrapped in first-strong isolates, so it does not drag the sentence's colon or numbers to the wrong side.
    const other = locale.dir === "rtl" ? /[A-Za-z]/ : /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;
    const isolate = (x: string) => (other.test(x) ? `\u2068${x}\u2069` : x);
    // A count of one or two may have its own wording (key.one, key.two): "one word", not "1 words"; كلمتان.
    const form = (key: string, n: unknown) => {
      // n may come already written in the locale's digits (t.num(x)).
      const c = [1, 2].find((x) => n === x || n === String(x) || n === num(x));
      const k = c === 1 ? `${key}.one` : c === 2 ? `${key}.two` : null;
      return k && messages.app?.[k] != null ? k : key;
    };
    const t = (key: string, vars: Record<string, string | number> = {}) => {
      const v = Object.fromEntries(
        Object.entries(vars).map(([k, x]) => [k, typeof x === "number" ? num(x) : isolate(x)]),
      );
      return fill(messages.app?.[form(key, vars.n)] ?? key, v);
    };
    const has = (key: string) => messages.app?.[key] != null;
    return Object.assign(t, { num, pct, has, href: (path: string) => `/${locale.code}${path}` });
  }, [messages, locale]);
}

/** XP per finished page and per star, from the gamification settings. */
export const xpRates = (catalog: Catalog) => ({
  perLesson: Number(catalog.settings["gamification.xpPerLesson"] ?? 0),
  perStar: Number(catalog.settings["gamification.xpPerStar"] ?? 0),
});

/**
 * A learner's points as their header shows them: each finished page by the repeat policy, plus XP per
 * page and per star, plus game points. Used wherever staff or classmates see someone's points.
 */
export function studentPoints(
  catalog: Catalog,
  lessons: { stars: number; bestScore: number; latestScore: number; cumulativeScore: number; completedCount: number }[],
  gamePoints: number,
) {
  const rules = catalog.scoring;
  const rates = xpRates(catalog);
  return lessons
    .filter((l) => l.completedCount > 0)
    .reduce(
      (n, l) => n + rates.perLesson + l.stars * rates.perStar + (rules ? effectiveScore(rules.repeatPolicy, l) : 0),
      gamePoints,
    );
}
