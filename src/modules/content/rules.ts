import { z } from "zod";

import arSeed from "../../../seed/rules/ar.json";
import enSeed from "../../../seed/rules/en.json";

/**
 * The rules pages of the original interactive book (seed/rules): for 28 pages, a few slides that build
 * the rule as a sum (ba + alif = baa), each with a line that says it. The words keep the book's teaching
 * colours (base and target roles); the text is in the reader's language, Arabic when a language has none.
 */
const part = z.union([
  z.object({ word: z.array(z.object({ text: z.string(), role: z.string() })).min(1) }),
  z.object({ op: z.string(), quiet: z.boolean() }),
  z.object({ label: z.string() }),
]);
const slide = z.object({ title: z.string().optional(), text: z.string(), lines: z.array(z.array(part)) });
const ruleSet = z.record(z.string(), z.array(slide));

export type RulePart = z.infer<typeof part>;
export type RuleSlide = z.infer<typeof slide>;

const SETS: Record<string, Record<string, RuleSlide[]>> = {
  ar: ruleSet.parse(arSeed),
  en: ruleSet.parse(enSeed),
};

/** The rule slides of one book page in a language (Arabic when that language has none); [] when it has none. */
export function ruleSlides(page: number, locale: string): RuleSlide[] {
  return SETS[locale]?.[String(page)] ?? SETS.ar[String(page)] ?? [];
}

/** The book pages that have rule slides. */
export const rulePages = (): number[] => Object.keys(SETS.ar).map(Number);
