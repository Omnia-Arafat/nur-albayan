"use client";

import Link from "@/components/app/link";
import { useEffect, useState } from "react";

import { useApp, useNumbering, useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { Meter, PrintButton } from "@/components/book/parts";
import { pillVars } from "@/components/book/word";
import type { LocalProfile } from "@/modules/progress/local";
import { type Unit, unitDone, unitsOf } from "@/modules/progress/skill";
import { opening } from "@/components/app/opening";

export type Stage = Unit;

/** The book's stages with the learner's progress through each (the same count as the skill levels). */
export const stagesOf = unitsOf;

const earned = unitDone;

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
                  className="nb-btn nb-btn-soft nb-btn-share"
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
    void opening<{ teacher?: string | null }>("me", "/api/v1/me").then((d) => live && setName(d?.teacher ?? null));
    return () => {
      live = false;
    };
  }, [linked]);
  return name;
}

/** One stage's certificate, made to print (or save as PDF) and give to the family. */
export function Certificate({ me, position }: { me: LocalProfile | null; position: number }) {
  const { lessons, locale, catalog } = useApp();
  const nu = useNumbering();
  const t = useT();
  const teacher = useTeacher(Boolean(me?.link));
  const stage = stagesOf(lessons, me).find((s) => s.position === position);
  const maxStars = Math.max(0, ...(catalog.scoring?.stars ?? []).map((s) => s.stars));
  const date = new Intl.DateTimeFormat(`${locale.code}-u-nu-${nu}`, { dateStyle: "long" });

  if (!me || !stage || !earned(stage))
    return (
      <section className="nb-card nb-anim-rise nb-center nb-cert-locked">
        <Icon name="lock" size={56} tone="gray" />
        <h1 className="nb-h1">{stage ? t("cert.headingOf", { unit: stage.title }) : t("cert.heading")}</h1>
        <p className="nb-sub">{t("cert.locked")}</p>
        {/* How far the stage is, and its next unread page, so the way to the certificate is one press away. */}
        {me && stage && (
          <>
            <Meter
              value={stage.done / stage.pages.length}
              palette="lime"
              label={t("cert.pages", { n: t.num(stage.done), total: t.num(stage.pages.length) })}
            />
            <span className="nb-muted">
              {t("cert.pages", { n: t.num(stage.done), total: t.num(stage.pages.length) })}
            </span>
            <Link
              href={t.href(
                `/cards/${stage.pages.find((p) => !me.records[String(p)]?.completedCount) ?? stage.pages[0]}`,
              )}
              className="nb-btn nb-btn-ok nb-w-auto"
            >
              {t("cert.next")} <Icon name="forward" size={22} />
            </Link>
          </>
        )}
        <Link href={t.href("/badges")} className="nb-btn nb-btn-quiet nb-w-auto">
          {t("cert.back")}
        </Link>
      </section>
    );

  return (
    <>
      <div className="nb-row nb-no-print">
        <Link href={t.href("/badges")} className="nb-btn nb-btn-quiet nb-w-auto">
          <Icon name="back" size={20} tone="lavender" /> {t("cert.back")}
        </Link>
        <PrintButton icon="certificate" label={t("cert.print")} />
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
