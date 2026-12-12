import data from "../../../seed/memory-themes.json";

/**
 * Picture themes for the memory game (seed/memory-themes.json): fruits, vehicles, sea animals and the rest. A picture
 * is a Fluent Emoji file in public/memory, a shape is drawn in code, and a number or letter is plain text.
 */
export type ThemeItem = {
  key: string;
  ar: string;
  en: string;
  icon?: string;
  shape?: string;
  glyph?: string;
};
export type Theme = { cover: string; items: ThemeItem[] };

export const THEMES = data.themes as Record<string, Theme>;
export const THEME_GROUPS = data.groups as { key: string; themes: string[] }[];
export const THEME_KEYS = THEME_GROUPS.flatMap((g) => g.themes);

/** The page's own words, kept as one more theme beside the pictures. */
export const WORDS_THEME = "words";

/** A theme's name for a picture or shape, in the reader's language (English when there is no other). */
export const itemName = (i: ThemeItem, locale: string) => (locale === "ar" ? i.ar : i.en);

/** Where a picture lives. */
export const pictureSrc = (icon: string) => `/memory/${icon}.svg`;

/** A theme other than `now`, picked from `roll` in [0, 1): the "Surprise me" button. */
export function surprise(now: string, roll: number) {
  const others = THEME_KEYS.filter((k) => k !== now);
  return others[Math.min(others.length - 1, Math.floor(roll * others.length))];
}
