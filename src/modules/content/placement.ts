import "server-only";

import { and, asc, eq, ne } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";

import { spread } from "@/modules/progress/placement";

import { wordsByIds, type Word } from "./service";

/** Cards in the placement test. */
export const PLACEMENT_CARDS = 30;

/**
 * The placement test: one word from each of 30 pages spread over the whole book, easiest first (book order),
 * a different word each time. Words fit to read at a glance: no passages or rules.
 */
export async function placementCards(db: Db, n = PLACEMENT_CARDS): Promise<Word[]> {
  const rows = await db
    .select({ id: s.items.id, text: s.items.searchText, page: s.lessons.bookPage })
    .from(s.items)
    .innerJoin(s.lessonSections, eq(s.lessonSections.id, s.items.sectionId))
    .innerJoin(s.lessons, eq(s.lessons.id, s.lessonSections.lessonId))
    .where(and(eq(s.items.isDrillable, true), ne(s.lessons.status, "archived")))
    .orderBy(asc(s.lessons.bookPage));
  const byPage = new Map<number, string[]>();
  for (const r of rows) {
    const words = r.text.trim().split(/\s+/).length;
    if (!r.text.trim() || words > 3 || r.text.length > 30) continue;
    byPage.set(r.page, [...(byPage.get(r.page) ?? []), r.id]);
  }
  const pages = [...byPage].map(([page, items]) => ({ page, items }));
  const ids = spread(pages, n, (items) => items[Math.floor(Math.random() * items.length)]);
  const words = await wordsByIds(db, ids);
  return words.sort((a, b) => a.bookPage - b.bookPage);
}
