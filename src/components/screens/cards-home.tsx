"use client";

import Link from "next/link";

import { useApp, useT } from "@/components/app/app-data";
import { Avatar } from "@/components/app/header";
import { Icon } from "@/components/book/icon";
import { Ribbon, Tag } from "@/components/book/parts";
import { ViewSwitch } from "@/components/book/view-switch";
import { pillVars } from "@/components/book/word";
import { active, openMistakes, totalStars } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

import { bookMap, isDone } from "./journey";

/**
 * The cards view's front page: every page that has words to read, stage by stage, each one a row that opens
 * that page card by card. The same flow as the original interactive pages, drawn with the book's own parts.
 */
export function CardsHome({ rulePages = [] }: { rulePages?: number[] }) {
  const { lessons, catalog } = useApp();
  const t = useT();
  const me = active(useDevice());
  const withCards = lessons.filter((l) => l.drillable > 0);
  const stages = bookMap(withCards);
  const bank = me ? openMistakes(me) : [];
  const withRules = new Set(rulePages);

  return (
    <main className="nb-page nb-cards-home">
      <ViewSwitch view="cards" />
      <section className="nb-card nb-cards-hero nb-anim-rise" style={pillVars("lavender")}>
        <h1 className="nb-h1">{t("cards.title")}</h1>
        <p className="nb-muted nb-m0">{t("cards.subtitle")}</p>
        <div className="nb-row nb-cards-hero-tags">
          <Tag palette="lavender">
            <Icon name="cards" size={20} /> {t("cards.total", { n: withCards.length })}
          </Tag>
          <Link href={t.href("/profile")} className="nb-cards-who nb-tr-press">
            <Avatar profile={me} />
            <span>{me?.name ?? t("profile.chip")}</span>
            <Tag palette="yellow">
              <Icon name="star" size={18} /> {t.num(me ? totalStars(me) : 0)}
            </Tag>
          </Link>
        </div>
      </section>

      {/* Like the original pages' page 0: a review of the words this learner still gets wrong. */}
      <section className="nb-cards-stage" aria-labelledby="nb-cards-stage-review">
        <div className="nb-row">
          <Ribbon colour="color.danger">{t.num(0)}</Ribbon>
          <h2 id="nb-cards-stage-review" className="nb-stage-title">
            {t("cards.reviewStage")}
          </h2>
        </div>
        <ol className="nb-cards-list">
          <li>
            <Link href={t.href("/mistakes")} className="nb-cards-row nb-tr-press" style={pillVars("salmon")}>
              <span className="nb-cards-row-top">
                <span className="nb-cards-num" aria-hidden="true">
                  <Icon name="review" size={30} tone="salmon" />
                </span>
                <span className="nb-cards-row-tags">
                  <Tag palette="salmon">{t("cards.reviewTag")}</Tag>
                </span>
              </span>
              <span className="nb-cards-row-title">{t("cards.reviewTitle")}</span>
              <span className="nb-cards-row-foot">
                <span>{t("cards.count", { n: bank.length })}</span>
                <Icon name="next" size={24} tone="lavender" className="nb-dir-flip" />
              </span>
            </Link>
          </li>
        </ol>
      </section>

      {stages.map((st, si) => {
        const pal = catalog.palette[si % catalog.palette.length] ?? "yellow";
        const pages = st.units.flatMap((u) => u.pages);
        return (
          <section key={st.position} className="nb-cards-stage" aria-labelledby={`nb-cards-stage-${st.position}`}>
            <div className="nb-row">
              <Ribbon colour={st.tagToken ?? "color.purple.deep"}>{t.num(st.position)}</Ribbon>
              <h2 id={`nb-cards-stage-${st.position}`} className="nb-stage-title">
                {st.title}
              </h2>
            </div>
            <ol className="nb-cards-list">
              {pages.map((p, n) => {
                const record = me?.records[String(p.bookPage)];
                const done = isDone(me, p.bookPage);
                return (
                  <li key={p.bookPage}>
                    <Link
                      href={t.href(`/cards/${p.bookPage}`)}
                      className="nb-cards-row nb-tr-press nb-anim-rise"
                      style={{
                        ...pillVars(pal),
                        animationDelay: `${Math.min(n, 8) * 40}ms`,
                      }}
                      data-done={done ? "" : undefined}
                    >
                      <span className="nb-cards-row-top">
                        <span className="nb-cards-num" aria-hidden="true">
                          {done ? <Icon name="check" size={30} tone="lime" /> : t.num(p.bookPage)}
                        </span>
                        <span className="nb-cards-row-tags">
                          {withRules.has(p.bookPage) && (
                            <Tag palette="peach">
                              <Icon name="book" size={16} /> {t("cards.rulesTag")}
                            </Tag>
                          )}
                          {record && record.stars > 0 && (
                            <span className="nb-cards-row-stars" aria-label={t("cards.stars", { n: record.stars })}>
                              {[0, 1, 2].map((i) => (
                                <Icon key={i} name="star" size={18} tone={i < record.stars ? undefined : "gray"} />
                              ))}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="nb-cards-row-title" lang="ar">
                        {p.title}
                      </span>
                      {p.subtitle && (
                        <span className="nb-cards-row-sub" lang="ar">
                          {p.subtitle}
                        </span>
                      )}
                      <span className="nb-cards-row-foot">
                        <span>
                          {t("lesson.pageTag", { page: p.bookPage })} · {t("cards.count", { n: p.drillable })}
                        </span>
                        <Icon name="next" size={24} tone="lavender" className="nb-dir-flip" />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
            <span className="nb-muted">
              {t("home.lessonsDone", {
                done: pages.filter((p) => isDone(me, p.bookPage)).length,
                total: pages.length,
              })}
            </span>
          </section>
        );
      })}
    </main>
  );
}
