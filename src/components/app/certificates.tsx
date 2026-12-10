"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { Meter } from "@/components/book/parts";
import { pillVars } from "@/components/book/word";
import type { LessonListItem } from "@/modules/content/service";
import type { LocalProfile } from "@/modules/progress/local";

export type Stage = {
  position: number;
  title: string;
  /** The stage's pages that have cards to read; a certificate needs every one of them finished. */
  pages: number[];
  done: number;
  stars: number;
};

/** The book's stages with the learner's progress through each (stages with no cards to read are left out). */
export function stagesOf(lessons: LessonListItem[], me: LocalProfile | null): Stage[] {
  const by = new Map<number, Stage>();
  for (const l of lessons) {
    if (l.drillable === 0) continue;
    const st = by.get(l.stagePosition) ?? {
      position: l.stagePosition,
      title: l.stageTitle ?? "",
      pages: [],
      done: 0,
      stars: 0,
    };
    const r = me?.records[String(l.bookPage)];
    st.pages.push(l.bookPage);
    if (r && r.completedCount > 0) st.done++;
    st.stars += r?.stars ?? 0;
    by.set(l.stagePosition, st);
  }
  return [...by.values()].sort((a, b) => a.position - b.position);
}

const earned = (s: Stage) => s.pages.length > 0 && s.done === s.pages.length;

/** The certificates on the achievements page: one per stage, open once all its pages are read. */
export function Certificates({ me }: { me: LocalProfile }) {
  const { lessons } = useApp();
  const t = useT();
  const stages = stagesOf(lessons, me);
  const got = stages.filter(earned).length;
  return (
    <section className="nb-card nb-anim-rise">
      <div className="nb-spread">
        <h2 className="nb-h2">{t("cert.title")}</h2>
        <span className="nb-muted">{t("cert.count", { n: t.num(got), total: t.num(stages.length) })}</span>
      </div>
      <p className="nb-sub">{t("cert.intro")}</p>
      <ul className="nb-grid nb-grid-200 nb-plain">
        {stages.map((s) => {
          const on = earned(s);
          return (
            <li
              key={s.position}
              className={`nb-cert-tile${on ? "" : " locked"}`}
              style={pillVars(on ? "yellow" : "gray")}
            >
              <Icon name={on ? "certificate" : "lock"} size={36} tone={on ? "yellow" : "gray"} />
              <b lang="ar" className="nb-book-text">
                {s.title}
              </b>
              <Meter
                value={s.done / s.pages.length}
                palette={on ? "yellow" : "lime"}
                label={t("cert.pages", { n: t.num(s.done), total: t.num(s.pages.length) })}
              />
              <span className="nb-muted nb-small">
                {t("cert.pages", { n: t.num(s.done), total: t.num(s.pages.length) })}
              </span>
              {on ? (
                <Link href={t.href(`/badges/certificate/${s.position}`)} className="nb-btn nb-btn-soft nb-btn-share">
                  {t("cert.open")}
                </Link>
              ) : (
                <Link
                  href={t.href(`/cards/${s.pages.find((p) => !me.records[String(p)]?.completedCount) ?? s.pages[0]}`)}
                  className="nb-chip-btn nb-tr-press"
                >
                  {t("cert.next")}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The teacher of the signed-in learner's class, when there is one; null otherwise. */
function useTeacher(linked: boolean) {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    if (!linked) return;
    let live = true;
    fetch("/api/v1/me", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ teacher?: string | null }>) : null))
      .then((d) => live && setName(d?.teacher ?? null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [linked]);
  return name;
}

/** One stage's certificate, made to print (or save as PDF) and give to the family. */
export function Certificate({ me, position }: { me: LocalProfile; position: number }) {
  const { lessons, locale, catalog } = useApp();
  const t = useT();
  const teacher = useTeacher(Boolean(me.link));
  const stage = stagesOf(lessons, me).find((s) => s.position === position);
  const maxStars = Math.max(0, ...(catalog.scoring?.stars ?? []).map((s) => s.stars));
  const date = new Intl.DateTimeFormat(`${locale.code}-u-nu-${locale.numberingSystem}`, { dateStyle: "long" });

  if (!stage || !earned(stage))
    return (
      <section className="nb-card nb-anim-rise nb-center">
        <Icon name="lock" size={56} tone="gray" />
        <p className="nb-sub">{t("cert.locked")}</p>
        <Link href={t.href("/badges")} className="nb-btn nb-btn-soft nb-w-auto">
          {t("cert.back")}
        </Link>
      </section>
    );

  return (
    <>
      <div className="nb-row nb-no-print">
        <Link href={t.href("/badges")} className="nb-btn nb-btn-quiet nb-w-auto">
          <Icon name="next" size={20} tone="lavender" className="nb-flip nb-dir-flip" /> {t("cert.back")}
        </Link>
        <button type="button" className="nb-btn nb-btn-soft nb-w-auto" onClick={() => window.print()}>
          <Icon name="certificate" size={22} /> {t("cert.print")}
        </button>
      </div>
      <article className="nb-cert" aria-label={t("cert.heading")}>
        <div className="nb-cert-in">
          <Icon name="certificate" size={72} />
          <p className="nb-cert-brand">{t("brand.name")}</p>
          <h1 className="nb-cert-h">{t("cert.heading")}</h1>
          <p className="nb-cert-line">{t("cert.givenTo")}</p>
          <p className="nb-cert-name" dir="auto">
            {me.name}
          </p>
          <p className="nb-cert-line">{t("cert.for")}</p>
          <p className="nb-cert-stage nb-book-text" lang="ar">
            {stage.title}
          </p>
          <p className="nb-cert-line">
            {t("cert.stats", {
              pages: t.num(stage.pages.length),
              stars: t.num(stage.stars),
              max: t.num(stage.pages.length * maxStars),
            })}
          </p>
          <p className="nb-cert-dua">{t("cert.dua")}</p>
          <div className="nb-cert-foot">
            <div>
              <span className="nb-cert-sign" dir="auto">
                {teacher ?? " "}
              </span>
              <span className="nb-muted">{t("cert.teacher")}</span>
            </div>
            <div>
              <span className="nb-cert-sign">{date.format(new Date())}</span>
              <span className="nb-muted">{t("cert.date")}</span>
            </div>
          </div>
        </div>
      </article>
    </>
  );
}
