"use client";

import Link from "@/components/app/link";

import { useApp, useNumbering, useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { Tag, PageHead } from "@/components/book/parts";
import type { TeacherFacts } from "@/modules/teachers/shared";

/**
 * Every teacher by name: what they wrote about their teaching, and what the site counts (classes, students, hours,
 * last day on the site). Most recently active first.
 */
export function AdminTeachers({ teachers }: { teachers: TeacherFacts[] }) {
  const t = useT();
  const { locale } = useApp();
  const nu = useNumbering();
  const date = new Intl.DateTimeFormat(`${locale.code}-u-nu-${nu}`, { dateStyle: "medium" });
  const day = (d: string) => date.format(new Date(d.length === 10 ? `${d}T12:00:00Z` : d));
  const hours = (sec: number) => t.num(Math.round((sec / 3600) * 10) / 10);
  const sorted = [...teachers].sort((a, b) => (b.lastActive ?? "").localeCompare(a.lastActive ?? ""));
  const list = (keys: string[], ns: string) => keys.map((k) => t(`${ns}.${k}`)).join(t("a11y.sep"));
  return (
    <div className="nb-stack-lg">
      <PageHead title={t("teachers.title")} intro={t("teachers.intro", { n: t.num(teachers.length) })} />
      {sorted.length ? (
        <ul className="nb-teacher-cards" role="list">
          {sorted.map((f) => (
            <li key={f.id} className="nb-card nb-teacher-card">
              <h2 className="nb-h2 nb-m0">{f.name}</h2>
              <dl className="nb-facts">
                <div>
                  <dt>{t("teachers.joined")}</dt>
                  <dd>{day(f.joinedAt)}</dd>
                </div>
                <div>
                  <dt>{t("teachers.lastActive")}</dt>
                  <dd>{f.lastActive ? day(f.lastActive) : t("usage.never")}</dd>
                </div>
                <div>
                  <dt>{t("teachers.classes")}</dt>
                  <dd>{t.num(f.classes)}</dd>
                </div>
                <div>
                  <dt>{t("teachers.students")}</dt>
                  <dd>{t.num(f.students)}</dd>
                </div>
                <div>
                  <dt>{t("teachers.hours")}</dt>
                  <dd>{hours(f.seconds)}</dd>
                </div>
                <div>
                  <dt>{t("teachers.hours30")}</dt>
                  <dd>{hours(f.seconds30)}</dd>
                </div>
              </dl>
              {f.card ? (
                <dl className="nb-facts">
                  {f.card.platforms.length > 0 && (
                    <div>
                      <dt>{t("card.platforms")}</dt>
                      <dd>{list(f.card.platforms, "card.platform")}</dd>
                    </div>
                  )}
                  {f.card.ages.length > 0 && (
                    <div>
                      <dt>{t("card.ages")}</dt>
                      <dd>{list(f.card.ages, "card.age")}</dd>
                    </div>
                  )}
                  {f.card.studentsLanguage && (
                    <div>
                      <dt>{t("card.language")}</dt>
                      <dd dir="auto">{f.card.studentsLanguage}</dd>
                    </div>
                  )}
                  {f.card.contact && (
                    <div>
                      <dt>{t("card.contact")}</dt>
                      <dd dir="auto">{f.card.contact}</dd>
                    </div>
                  )}
                  {f.card.heardFrom && (
                    <div>
                      <dt>{t("card.heardFrom")}</dt>
                      <dd>{t(`card.heard.${f.card.heardFrom}`)}</dd>
                    </div>
                  )}
                </dl>
              ) : (
                <Tag palette="yellow">{t("teachers.noCard")}</Tag>
              )}
              <Link
                href={`${t.href("/admin/notices")}?to=${f.id}`}
                className="nb-btn nb-btn-soft nb-w-auto nb-self-start"
                aria-label={t("teachers.messageTo", { name: f.name })}
              >
                <Icon name="share" size={20} /> {t("teachers.message")}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="nb-card nb-muted">{t("teachers.none")}</p>
      )}
    </div>
  );
}
