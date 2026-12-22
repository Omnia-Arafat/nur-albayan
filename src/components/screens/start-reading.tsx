"use client";

import Link from "@/components/app/link";

import { useApp, useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { active } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

import { currentPage } from "./journey";

/**
 * The way forward from an empty list of words: a button that opens the page to read next (the first page for a new
 * reader), so a child who finds nothing here yet has one thing to do.
 */
export function StartReading() {
  const t = useT();
  const { lessons } = useApp();
  const page = currentPage(lessons, active(useDevice()));
  if (!page) return null;
  return (
    <Link href={t.href(`/cards/${page.bookPage}`)} className="nb-btn nb-btn-ok nb-w-auto">
      <Icon name="book" size={22} colours={{ fill: "color.surface", line: "color.surface" }} />{" "}
      {t("words.startReading", { page: t.num(page.bookPage) })}
    </Link>
  );
}
