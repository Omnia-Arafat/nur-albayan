"use client";

import Link from "@/components/app/link";

import { useT } from "@/components/app/app-data";

import credits from "../../../seed/credits.json";

/**
 * The dedication line at the foot of the book's index (ui_messages book.dua, editable in the admin texts), signed by
 * the sheikh who first built the interactive pages, with a link to the team and review board (/credits).
 * It is the same Arabic line in every language; an empty text hides it.
 */
export function Dua() {
  const t = useT();
  if (!t.has("book.dua")) return null;
  const text = t("book.dua").trim();
  if (!text) return null;
  return (
    <p className="nb-dua" dir="rtl" lang="ar">
      {text}
      <span className="nb-dua-by">
        — <bdi>{credits.duaBy}</bdi> · <Link href={t.href("/credits")}>{t("credits.title")}</Link>
      </span>
    </p>
  );
}
