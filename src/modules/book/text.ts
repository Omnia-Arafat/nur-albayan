/** Text helpers for book items: which script an item is printed in, and its plain search text. */
import type { ContentSegment } from "@/db/seed/content";

/**
 * The book prints Qur'anic text in the Uthmani script and everything else in naskh, even side by side
 * in one table. Uthmani marks (the sukun ۡ, hamzat al-wasl ٱ, open tanween, the small meem, pause marks)
 * make an item Uthmani; the naskh round sukun ْ makes it naskh; an item with neither takes the page's script:.
 */
const UTHMANI_MARKS = /[\u0671\u06D6-\u06DC\u06E1\u06E2\u06ED\u08F0-\u08F2]/;
const NASKH_MARKS = /\u0652/;
export function scriptOf(segments: ContentSegment[], fallback: "naskh" | "uthmani"): "naskh" | "uthmani" {
  const text = segments.map((s) => s.text).join("");
  if (UTHMANI_MARKS.test(text)) return "uthmani";
  if (NASKH_MARKS.test(text)) return "naskh";
  return fallback;
}

/** Plain text without harakat, Qur'anic marks, tatweel or joiners: the item's search text. */
export const stripTashkeel = (s: string) =>
  s
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200D]/g, "")
    .replace(/\s+/g, " ")
    .trim();
