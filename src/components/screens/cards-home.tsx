"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { pageScan } from "@/modules/book/page-image";
import { Icon } from "@/components/book/icon";
import { Ribbon, Tag } from "@/components/book/parts";
import { pillVars } from "@/components/book/word";
import { active, openMistakes } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

import { bookMap, isDone } from "./journey";

// The units this browser has folded away, by stage position (a JSON list); none on a first visit, so all open.
const FOLDED = "nur-albayan.cards.folded";
const listeners = new Set<() => void>();
const readFolded = () => {
  try {
    return window.localStorage.getItem(FOLDED) ?? "";
  } catch {
    return "";
  }
};
const writeFolded = (positions: number[]) => {
  try {
    window.localStorage.setItem(FOLDED, JSON.stringify(positions));
  } catch {
    // Private mode: the units open again on the next visit, which is harmless.
  }
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const parseFolded = (raw: string): number[] => {
  try {
    const v: unknown = JSON.parse(raw || "[]");
    return Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
  } catch {
    return [];
  }
};

/**
 * The site's front page: every page of the book, stage by stage, each one a row named by its page number that
 * opens the page (the full page, or card by card).
 */
export function CardsHome({ rulePages = [] }: { rulePages?: number[] }) {
  const { lessons, catalog } = useApp();
  const t = useT();
  const me = active(useDevice());
  const stages = bookMap(lessons);
  const bank = me ? openMistakes(me) : [];
  const withRules = new Set(rulePages);
  const started = Object.values(me?.records ?? {}).some((r) => r.completedCount > 0);
  // Where to go on: the first page not done after the last one done (else the first page not done at all).
  const all = stages.flatMap((st) => st.units.flatMap((u) => u.pages));
  const lastDone = all.findLastIndex((p) => isDone(me, p.bookPage));
  const next = started
    ? (all.slice(lastDone + 1).find((p) => !isDone(me, p.bookPage)) ?? all.find((p) => !isDone(me, p.bookPage)))
    : undefined;
  const foldedRaw = useSyncExternalStore(subscribe, readFolded, () => "");
  const folded = new Set(parseFolded(foldedRaw));
  const toggle = (position: number) => {
    const nextSet = new Set(folded);
    if (nextSet.has(position)) nextSet.delete(position);
    else nextSet.add(position);
    writeFolded([...nextSet]);
  };

  return (
    <main className="nb-page nb-cards-home">
      <div className="nb-cards-head">
        <h1 className="nb-h2 nb-m0">{t("cards.title")}</h1>
        <Tag palette="lavender">
          <Icon name="cards" size={18} /> {t("cards.pages", { n: lessons.length })}
        </Tag>
      </div>

      {/* A learner who has not read yet is offered the placement test, then its suggested start page. */}
      {!started && (
        <section className="nb-placement-band nb-anim-rise" style={pillVars("lavender")}>
          <Icon name="flag" size={36} />
          <p className="nb-m0">
            {me?.placement ? t("placement.yourStart", { page: me.placement.start }) : t("placement.invite")}
          </p>
          <span className="nb-row">
            {me?.placement && (
              <Link href={t.href(`/cards/${me.placement.start}`)} className="nb-btn nb-btn-ok nb-w-auto">
                {t("placement.open", { page: me.placement.start })}
              </Link>
            )}
            <Link href={t.href("/placement")} className="nb-btn nb-btn-soft nb-w-auto">
              {me?.placement ? t("placement.retake") : t("placement.take")}
            </Link>
          </span>
        </section>
      )}

      {next && (
        <section className="nb-continue-band nb-anim-rise" style={pillVars("lime")} aria-labelledby="nb-continue">
          <Icon name="book" size={36} />
          <p className="nb-m0">
            <b id="nb-continue">{t("cards.continue")}</b>
            <br />
            <span>
              {t("cards.pageName", { page: t.num(next.bookPage) })}
              {" · "}
              <span lang="ar">{next.title}</span>
            </span>
          </p>
          <Link href={t.href(`/cards/${next.bookPage}`)} className="nb-btn nb-btn-ok nb-btn-big nb-w-auto">
            {t("cards.continueOpen", { page: t.num(next.bookPage) })} <Icon name="forward" size={22} />
          </Link>
        </section>
      )}

      {/* Like the original pages' page 0: a review of the words this learner still gets wrong. */}
      <section className="nb-cards-stage" aria-labelledby="nb-cards-stage-review">
        <div className="nb-row">
          <Ribbon colour="color.danger" aria-hidden="true">
            <Icon name="review" size={18} colours={{ fill: "color.surface", line: "color.surface" }} />
          </Ribbon>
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
              </span>
              <span className="nb-cards-row-title">{t("cards.reviewTitle")}</span>
              <span className="nb-cards-row-foot">
                <span>{bank.length ? t("cards.count", { n: bank.length }) : t("cards.bankEmpty")}</span>
                <Icon name="forward" size={24} tone="lavender" />
              </span>
            </Link>
          </li>
        </ol>
      </section>

      <div className="nb-row nb-fold-all">
        <button type="button" className="nb-btn nb-btn-soft nb-w-auto" onClick={() => writeFolded([])}>
          {t("cards.expandAll")}
        </button>
        <button
          type="button"
          className="nb-btn nb-btn-soft nb-w-auto"
          onClick={() => writeFolded(stages.map((st) => st.position))}
        >
          {t("cards.collapseAll")}
        </button>
      </div>

      {stages.map((st, si) => {
        const pal = catalog.palette[si % catalog.palette.length] ?? "yellow";
        const pages = st.units.flatMap((u) => u.pages);
        const open = !folded.has(st.position);
        const list = `nb-cards-list-${st.position}`;
        return (
          <section key={st.position} className="nb-cards-stage" aria-labelledby={`nb-cards-stage-${st.position}`}>
            <div className="nb-row">
              <Ribbon colour={st.tagToken ?? "color.purple.deep"} aria-hidden="true">
                {t.num(st.position)}
              </Ribbon>
              {/* Each unit folds away behind its heading's button, which says whether it is open. */}
              <h2 id={`nb-cards-stage-${st.position}`} className="nb-stage-title">
                <button
                  type="button"
                  className="nb-fold"
                  aria-expanded={open}
                  aria-controls={list}
                  onClick={() => toggle(st.position)}
                >
                  {st.title}
                  <span className="nb-fold-chev" aria-hidden="true" />
                </button>
              </h2>
            </div>
            <ol className="nb-cards-list" id={list} hidden={!open}>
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
                          {pageScan(p.bookPage, true) ? (
                            <>
                              {/* The page as printed, so a teacher knows it at a glance. */}
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img className="nb-scan-thumb" src={pageScan(p.bookPage, true)!} alt="" loading="lazy" />
                              {done && (
                                <span className="nb-scan-done">
                                  <Icon name="check" size={22} tone="lime" />
                                </span>
                              )}
                            </>
                          ) : done ? (
                            <Icon name="check" size={30} tone="lime" />
                          ) : (
                            <Icon name="book" size={28} />
                          )}
                        </span>
                        <span className="nb-cards-row-tags">
                          {withRules.has(p.bookPage) && (
                            <Tag palette="peach">
                              <Icon name="book" size={16} /> {t("cards.rulesTag")}
                            </Tag>
                          )}
                          {record && record.stars > 0 && (
                            <span
                              className="nb-cards-row-stars"
                              role="img"
                              aria-label={t("cards.stars", { n: record.stars })}
                            >
                              {[0, 1, 2].map((i) => (
                                <Icon key={i} name="star" size={18} tone={i < record.stars ? undefined : "gray"} />
                              ))}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="nb-cards-row-title">{t("cards.pageName", { page: t.num(p.bookPage) })}</span>
                      <span className="nb-cards-row-sub" lang="ar">
                        {p.title}
                      </span>
                      {done && <span className="nb-sr-only">{t("cards.pageDone")}</span>}
                      <span className="nb-cards-row-foot">
                        <span>{p.drillable > 0 ? t("cards.count", { n: p.drillable }) : t("cards.fullPage")}</span>
                        <Icon name="forward" size={24} tone="lavender" />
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
