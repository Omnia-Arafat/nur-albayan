"use client";

import Link from "next/link";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";

/**
 * The two ways to go through the book: the printed page ("Book") or card by card ("Cards"). `page` keeps
 * the same book page when there is one, so switching never loses your place.
 */
export function ViewSwitch({ view, page }: { view: "book" | "cards"; page?: number }) {
  const t = useT();
  const to = (v: "book" | "cards") =>
    v === "book" ? (page ? `/lesson/${page}` : "") : page ? `/cards/${page}` : "/cards";
  return (
    <nav className="nb-seg nb-view-switch" aria-label={t("view.label")}>
      {(["book", "cards"] as const).map((v) => (
        <Link key={v} href={t.href(to(v))} className="nb-tr-state" aria-current={v === view ? "page" : undefined}>
          <Icon name={v === "book" ? "book" : "grid-3"} size={22} tone={v === view ? undefined : "gray"} />
          {t(`view.${v}`)}
        </Link>
      ))}
    </nav>
  );
}
