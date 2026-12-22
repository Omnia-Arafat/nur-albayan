import { and, asc, count, eq, inArray, ne } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";

export type LessonListItem = {
  slug: string;
  bookPage: number;
  status: string;
  title: string;
  subtitle: string | null;
  unitTag: string | null;
  lessonTag: string | null;
  stagePosition: number;
  stageTitle: string | null;
  stageTagToken: string | null;
  unitPosition: number;
  unitTitle: string | null;
  /** Words on the page a learner can read aloud and be graded on; games need at least one. */
  drillable: number;
};

export type Segment = { text: string; role: string; cellBreakAfter: boolean };
export type Item = {
  id: string;
  cardType: string;
  script: "naskh" | "uthmani";
  rowBand: number;
  isDrillable: boolean;
  searchText: string;
  /** The book's decorative colour for the item's letters (a colour name), or null. */
  tint: string | null;
  /** The word as it is read, on cards, games and the mistake bank. */
  segments: Segment[];
  /** Cells printed before the word in its section's strip (the letter's forms over a picture), else empty. */
  strip: Segment[];
  /** The card as nur-albayan-dataset records it, drawn letter by letter in its colours by public/nur; else null. */
  card: NurCard | null;
};
/** A card of nur-albayan-dataset (pages/NNN.json): its text and the colour of every letter and mark. */
export type NurCard = { id: string; script: string; text: string; [key: string]: unknown };
/** A printed page in the shape nur-albayan-dataset gives it, for public/nur/render.js. */
export type NurPage = {
  page: number;
  script: string;
  header: Record<string, unknown>;
  sections: { kind: string; options: Record<string, unknown>; cards: NurCard[] }[];
};
export type Section = {
  id: string;
  kind: string;
  config: Record<string, unknown>;
  label: string | null;
  title: string | null;
  paletteFills: string[];
  rowsPerColor: number;
  items: Item[];
};
export type Lesson = LessonListItem & {
  teacherNote: string | null;
  observeTag: string | null;
  sections: Section[];
  /** The page as the dataset prints it, when every card of it comes from the dataset; else null. */
  nurPage: NurPage | null;
};

const pick = <T extends { locale: string }>(rows: T[], locale: string, fallback: string) =>
  rows.find((r) => r.locale === locale) ?? rows.find((r) => r.locale === fallback) ?? rows[0];

async function defaultLocale(db: Db) {
  const [l] = await db.select().from(s.locales).where(eq(s.locales.isDefault, true));
  return l?.code ?? "en";
}

/**
 * Every lesson (one per printed page) in book order, for the journey map; or only `bookPage`'s. Archived pages are
 * left out. Reads just what it gives back: the whole row carries the printed page too, a hundred times over.
 */
export async function listLessons(db: Db, locale: string, bookPage?: number): Promise<LessonListItem[]> {
  const fb = await defaultLocale(db);
  const rows = await db
    .select({
      lesson: { id: s.lessons.id, slug: s.lessons.slug, bookPage: s.lessons.bookPage, status: s.lessons.status },
      unit: { id: s.units.id, position: s.units.position },
      stage: { id: s.stages.id, position: s.stages.position, tagTokenKey: s.stages.tagTokenKey },
    })
    .from(s.lessons)
    .innerJoin(s.units, eq(s.units.id, s.lessons.unitId))
    .innerJoin(s.stages, eq(s.stages.id, s.units.stageId))
    .where(and(ne(s.lessons.status, "archived"), bookPage === undefined ? undefined : eq(s.lessons.bookPage, bookPage)))
    .orderBy(asc(s.lessons.bookPage));
  const ids = rows.map((r) => r.lesson.id);
  const counts = ids.length
    ? await db
        .select({ lessonId: s.lessonSections.lessonId, n: count() })
        .from(s.items)
        .innerJoin(s.lessonSections, eq(s.lessonSections.id, s.items.sectionId))
        .where(and(inArray(s.lessonSections.lessonId, ids), eq(s.items.isDrillable, true)))
        .groupBy(s.lessonSections.lessonId)
    : [];
  const drillable = new Map(counts.map((c) => [c.lessonId, Number(c.n)]));
  const unitIds = [...new Set(rows.map((r) => r.unit.id))];
  const stageIds = [...new Set(rows.map((r) => r.stage.id))];
  const sg = stageIds.length
    ? await db.select().from(s.stagesI18n).where(inArray(s.stagesI18n.entityId, stageIds))
    : [];
  const tr = ids.length ? await db.select().from(s.lessonsI18n).where(inArray(s.lessonsI18n.entityId, ids)) : [];
  const ut = unitIds.length ? await db.select().from(s.unitsI18n).where(inArray(s.unitsI18n.entityId, unitIds)) : [];
  return rows.map(({ lesson, unit, stage }) => {
    const t = pick(
      tr.filter((x) => x.entityId === lesson.id),
      locale,
      fb,
    );
    const u = pick(
      ut.filter((x) => x.entityId === unit.id),
      locale,
      fb,
    );
    const g = pick(
      sg.filter((x) => x.entityId === stage.id),
      locale,
      fb,
    );
    return {
      slug: lesson.slug,
      bookPage: lesson.bookPage,
      status: lesson.status,
      title: t?.title ?? lesson.slug,
      subtitle: t?.subtitle ?? null,
      unitTag: t?.unitTag ?? null,
      lessonTag: t?.lessonTag ?? null,
      stagePosition: stage.position,
      stageTitle: g?.title ?? null,
      stageTagToken: stage.tagTokenKey,
      unitPosition: unit.position,
      unitTitle: u?.title ?? null,
      drillable: drillable.get(lesson.id) ?? 0,
    };
  });
}

/** One printed page with its sections, items and coloured segments, in print order. */
export async function getLesson(db: Db, bookPage: number, locale: string): Promise<Lesson | null> {
  const fb = await defaultLocale(db);
  const [head] = await listLessons(db, locale, bookPage);
  if (!head) return null;
  const [lesson] = await db.select().from(s.lessons).where(eq(s.lessons.bookPage, bookPage));
  const [t] = [pick(await db.select().from(s.lessonsI18n).where(eq(s.lessonsI18n.entityId, lesson.id)), locale, fb)];
  const sections = await db
    .select({ section: s.lessonSections, palette: s.pillPalettes })
    .from(s.lessonSections)
    .leftJoin(s.pillPalettes, eq(s.pillPalettes.id, s.lessonSections.pillPaletteId))
    .where(eq(s.lessonSections.lessonId, lesson.id))
    .orderBy(asc(s.lessonSections.position));
  const [defaultPalette] = await db.select().from(s.pillPalettes).where(eq(s.pillPalettes.isDefault, true));
  const sectionIds = sections.map((x) => x.section.id);
  const st = sectionIds.length
    ? await db.select().from(s.lessonSectionsI18n).where(inArray(s.lessonSectionsI18n.entityId, sectionIds))
    : [];
  const items = sectionIds.length
    ? await db.select().from(s.items).where(inArray(s.items.sectionId, sectionIds)).orderBy(asc(s.items.position))
    : [];
  const itemIds = items.map((i) => i.id);
  const segs = itemIds.length
    ? await db
        .select()
        .from(s.itemSegments)
        .where(and(inArray(s.itemSegments.itemId, itemIds)))
        .orderBy(asc(s.itemSegments.position))
    : [];
  const built = {
    ...head,
    teacherNote: t?.teacherNote ?? null,
    observeTag: t?.observeTag ?? null,
    sections: sections.map(({ section, palette }) => {
      const l = pick(
        st.filter((x) => x.entityId === section.id),
        locale,
        fb,
      );
      const pal = palette ?? defaultPalette;
      return {
        id: section.id,
        kind: section.kind,
        config: section.config as Record<string, unknown>,
        // A label printed in the book (page 7's "الحروف المتشابهة كتابة") may sit in the section's config only.
        label:
          l?.label ??
          (typeof section.config === "object" && section.config && "label" in section.config
            ? String((section.config as { label: unknown }).label)
            : null),
        title: l?.title ?? null,
        paletteFills: pal?.fillTokenKeys ?? [],
        rowsPerColor: pal?.rowsPerColor ?? 1,
        items: items
          .filter((i) => i.sectionId === section.id)
          .map((i) => ({
            id: i.id,
            cardType: i.cardTypeKey,
            script: i.script,
            rowBand: i.rowBand,
            isDrillable: i.isDrillable,
            searchText: i.searchText,
            tint: i.tintTokenKey?.replace(/^color\./, "") ?? null,
            card: (i.card as NurCard | null) ?? null,
            ...splitStrip(
              segs
                .filter((g) => g.itemId === i.id)
                .map((g) => ({ text: g.text, role: g.roleKey, cellBreakAfter: g.cellBreakAfter })),
              Array.isArray((section.config as { stripColors?: unknown }).stripColors),
            ),
          })),
      };
    }),
  };
  return { ...built, nurPage: nurPageOf(lesson.nur, built.sections) };
}

/** The dataset's page from the lesson's header and its sections' cards; null unless every card has one. */
export function nurPageOf(nur: unknown, sections: Section[]): NurPage | null {
  const head = nur as { page?: number; script?: string; header?: Record<string, unknown> } | null;
  if (!head?.page || !sections.length) return null;
  const out: NurPage["sections"] = [];
  for (const sec of sections) {
    const def = (sec.config as { nur?: { kind: string; options: Record<string, unknown> } }).nur;
    if (!def || sec.items.some((i) => !i.card)) return null;
    out.push({ kind: def.kind, options: def.options, cards: sec.items.map((i) => i.card!) });
  }
  return { page: head.page, script: head.script ?? "", header: head.header ?? {}, sections: out };
}

/**
 * In a section printed with a strip of coloured cells (the picture cards: غَـ ـغَـ ـغَ over the picture of
 * غَسالة), every cell but the last is the strip and the last is the word. Elsewhere the item is all word.
 */
export function splitStrip(all: Segment[], hasStrip: boolean): { segments: Segment[]; strip: Segment[] } {
  if (!hasStrip) return { segments: all, strip: [] };
  let last = -1;
  all.forEach((g, k) => {
    if (g.cellBreakAfter && k < all.length - 1) last = k;
  });
  return { strip: all.slice(0, last + 1), segments: all.slice(last + 1) };
}

export type Word = {
  id: string;
  bookPage: number;
  script: "naskh" | "uthmani";
  /** The word's nur-albayan-dataset card id, or null. */
  card: string | null;
  segments: { text: string; role: string; cellBreakAfter?: boolean }[];
};

/** Words by item id, as cards and the album draw them. Unknown ids are left out. */
export async function wordsByIds(db: Db, ids: string[]): Promise<Word[]> {
  if (!ids.length) return [];
  const [rows, segs] = await Promise.all([
    db
      .select({ id: s.items.id, script: s.items.script, card: s.items.card, bookPage: s.lessons.bookPage })
      .from(s.items)
      .innerJoin(s.lessonSections, eq(s.lessonSections.id, s.items.sectionId))
      .innerJoin(s.lessons, eq(s.lessons.id, s.lessonSections.lessonId))
      .where(inArray(s.items.id, ids)),
    db.select().from(s.itemSegments).where(inArray(s.itemSegments.itemId, ids)).orderBy(asc(s.itemSegments.position)),
  ]);
  // A letter tile's letter and its name sit in separate cells (cellBreakAfter), so they are not drawn as one word.
  const byItem = new Map<string, { text: string; role: string; cellBreakAfter?: boolean }[]>();
  for (const g of segs)
    byItem.set(g.itemId, [
      ...(byItem.get(g.itemId) ?? []),
      { text: g.text, role: g.roleKey, cellBreakAfter: g.cellBreakAfter || undefined },
    ]);
  return rows.map((r) => ({
    id: r.id,
    bookPage: r.bookPage,
    script: r.script,
    card: (r.card as { id?: string } | null)?.id ?? null,
    segments: byItem.get(r.id) ?? [],
  }));
}
