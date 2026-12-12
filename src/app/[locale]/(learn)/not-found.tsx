"use client";

import Link from "next/link";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";

/** A page the site does not have: said in the reader's language, with the way back to the lessons. */
export default function NotFound() {
  const t = useT();
  return (
    <main className="nb-page">
      <section className="nb-card nb-anim-rise nb-center">
        <h1 className="nb-h1">{t("notFound.title")}</h1>
        <p className="nb-muted nb-m0">{t("notFound.text")}</p>
        <div className="nb-row nb-center nb-wrap">
          <Link href={t.href("/cards")} className="nb-btn nb-btn-ok nb-w-auto">
            <Icon name="cards" size={22} colours={{ fill: "color.surface", line: "color.surface" }} /> {t("nav.cards")}
          </Link>
          <Link href={t.href("/games")} className="nb-btn nb-btn-soft nb-w-auto">
            {t("nav.games")}
          </Link>
        </div>
      </section>
    </main>
  );
}
