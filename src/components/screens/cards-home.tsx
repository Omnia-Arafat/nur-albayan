"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useSyncExternalStore } from "react";

import { useMe } from "@/components/app/account";
import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { Select } from "@/components/book/controls";
import { typedNumber } from "@/components/book/number-nav";
import { pageScan } from "@/modules/book/page-image";
import { Icon } from "@/components/book/icon";
import { Ribbon, Tag } from "@/components/book/parts";
import { pillVars } from "@/components/book/word";
import { active, openMistakes } from "@/modules/progress/local";
import { useDevice, writeDevice } from "@/modules/progress/store";

import { bookMap, isDone } from "./journey";

// The units this browser has folded away, by stage position (a JSON list). On a first visit (nothing stored) every
// unit is folded but the reader's current one.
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
const parseFolded = (raw: string): number[] | null => {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v)
      ? v.filter((x): x is number => typeof x === "number")
      : [];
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
  const withRules = new Set(rulePages);
  const started = Object.values(me?.records ?? {}).some(
    (r) => r.completedCount > 0,
  );
  // A teacher is not offered the placement test: it is the learner's (they can still open it from its page).
  const staff = useMe().me?.viewer?.staff === true;
  // Where to go on: the first page not done after the last one done (else the first page not done at all).
  const all = stages.flatMap((st) => st.units.flatMap((u) => u.pages));
  const lastDone = all.findLastIndex((p) => isDone(me, p.bookPage));
  const next = started
    ? (all.slice(lastDone + 1).find((p) => !isDone(me, p.bookPage)) ??
      all.find((p) => !isDone(me, p.bookPage)))
    : undefined;
  // What to read again: the pages read with fewer stars than the most (weakest first), and the words to practise.
  const most = Math.max(
    0,
    ...(catalog.scoring?.stars ?? []).map((s) => s.stars),
  );
  const weak = lessons
    .map((l) => ({ l, r: me?.records[String(l.bookPage)] }))
    .filter((x) => x.r && x.r.completedCount > 0 && x.r.stars < most)
    .sort((a, b) => a.r!.stars - b.r!.stars || a.l.bookPage - b.l.bookPage)
    .slice(0, 3);
  const practice = me ? openMistakes(me).length : 0;
  const foldedRaw = useSyncExternalStore(subscribe, readFolded, () => "");
  // The reader's current unit: the one holding the page to go on from, else the first.
  const currentStage =
    (next &&
      stages.find((st) => st.units.some((u) => u.pages.includes(next)))) ??
    stages[0];
  const folded = new Set(
    parseFolded(foldedRaw) ??
      stages
        .map((st) => st.position)
        .filter((pos) => pos !== currentStage?.position),
  );
  const toggle = (position: number) => {
    const nextSet = new Set(folded);
    if (nextSet.has(position)) nextSet.delete(position);
    else nextSet.add(position);
    writeFolded([...nextSet]);
  };

  const device = useDevice();
  // The readers on this device, to switch between (a teacher picks the student in the header instead).
  const readers = device.profiles.map((p) => ({ value: p.id, label: p.name }));
  const router = useRouter();
  // Go straight to a page by its number (typed in the book's digits or Latin ones).
  const goId = useId();
  const [goTo, setGoTo] = useState("");
  const [goError, setGoError] = useState(false);
  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const n = typedNumber(goTo);
    if (!lessons.some((l) => l.bookPage === n)) {
      setGoError(true);
      announce(t("cards.goMissing"));
      return;
    }
    router.push(t.href(`/cards/${n}`));
  };

  return (
    <main className="nb-page nb-cards-home">
      {/* One row on top: the title, where to go on, and the units opened or folded; the units come straight after. */}
      <div className="nb-cards-head">
        <h1 className="nb-h2 nb-m0">{t("cards.title")}</h1>
        <Tag palette="lavender">
          <Icon name="cards" size={18} />{" "}
          {t("cards.pages", { n: lessons.length })}
        </Tag>
        <span className="nb-cards-head-end">
          {next && (
            <Link
              href={t.href(`/cards/${next.bookPage}`)}
              className="nb-btn nb-btn-ok nb-w-auto"
              title={next.title}
            >
              {t("cards.continueOpen", { page: t.num(next.bookPage) })}{" "}
              <Icon name="forward" size={22} />
            </Link>
          )}
        </span>
        {/* The second line: who reads now, a page to open by its number, and the units opened or folded. */}
        <div className="nb-cards-head-tools">
          {/* A teacher picks the student in the header; a family device switches its readers here. */}
          {!staff && readers.length > 1 && me && (
            <Select
              label={t("cards.reader")}
              value={me.id}
              options={readers}
              onChange={(id) => writeDevice({ ...device, activeId: id })}
            />
          )}
          <form className="nb-cards-go" onSubmit={go}>
            <label className="nb-label" htmlFor={goId}>
              {t("cards.goLabel")}
            </label>
            <span className="nb-cards-go-row">
              <input
                id={goId}
                className="nb-input"
                inputMode="numeric"
                autoComplete="off"
                enterKeyHint="go"
                size={4}
                value={goTo}
                aria-invalid={goError || undefined}
                aria-describedby={goError ? `${goId}-err` : undefined}
                onChange={(e) => {
                  setGoTo(e.target.value);
                  setGoError(false);
                }}
              />
              <button type="submit" className="nb-btn nb-btn-soft nb-w-auto">
                {t("cards.goOpen")}
              </button>
            </span>
            {goError && (
              <span id={`${goId}-err`} className="nb-error nb-small">
                {t("cards.goMissing")}
              </span>
            )}
          </form>
          <span className="nb-cards-fold-all">
            <button
              type="button"
              className="nb-btn nb-btn-soft nb-w-auto"
              onClick={() => writeFolded([])}
            >
              {t("cards.expandAll")}
            </button>
            <button
              type="button"
              className="nb-btn nb-btn-soft nb-w-auto"
              onClick={() => writeFolded(stages.map((st) => st.position))}
            >
              {t("cards.collapseAll")}
            </button>
          </span>
        </div>
      </div>

      {/* A learner who has not read yet is offered the placement test first, above the units, then its suggested start page. */}
      {!started && !staff && (
        <section
          className="nb-placement-band nb-anim-rise"
          style={pillVars("lavender")}
        >
          <Icon name="flag" size={36} />
          <p className="nb-m0">
            {me?.placement
              ? t("placement.yourStart", { page: me.placement.start })
              : t("placement.invite")}
          </p>
          <span className="nb-row">
            {me?.placement && (
              <Link
                href={t.href(`/cards/${me.placement.start}`)}
                className="nb-btn nb-btn-ok nb-w-auto"
              >
                {t("placement.open", { page: me.placement.start })}
              </Link>
            )}
            <Link
              href={t.href("/placement")}
              className={`nb-btn ${me?.placement ? "nb-btn-soft" : "nb-btn-ok"} nb-w-auto`}
            >
              {me?.placement ? t("placement.retake") : t("placement.take")}
            </Link>
          </span>
        </section>
      )}

      {(weak.length > 0 || practice > 0) && (
        <section
          className="nb-card nb-review-band nb-anim-rise"
          aria-labelledby="nb-review-title"
        >
          <h2 className="nb-h3 nb-m0" id="nb-review-title">
            {t("review.title")}
          </h2>
          {weak.length > 0 && (
            <ul className="nb-plain nb-review-list">
              {weak.map(({ l, r }) => (
                <li key={l.slug}>
                  <Link
                    href={t.href(`/cards/${l.bookPage}`)}
                    className="nb-review-row nb-tr-press"
                  >
                    {/* Seen at a glance; a screen reader hears the page number once, in the line under the title. */}
                    <span
                      className="nb-review-page"
                      aria-hidden="true"
                      style={pillVars("peach")}
                    >
                      {t.num(l.bookPage)}
                    </span>
                    <span className="nb-review-text">
                      <b className="nb-book-text" lang="ar">
                        {l.title}
                      </b>
                      <span className="nb-muted nb-small">
                        {t("review.page", { page: t.num(l.bookPage) })} ·{" "}
                        {t("review.times", { n: t.num(r!.completedCount) })}
                      </span>
                    </span>
                    <span
                      className="nb-review-stars"
                      role="img"
                      aria-label={t("review.stars", {
                        n: t.num(r!.stars),
                        total: t.num(most),
                      })}
                    >
                      {Array.from({ length: most }, (_, i) => (
                        <Icon
                          key={i}
                          name="star"
                          size={20}
                          tone={i < r!.stars ? undefined : "yellow"}
                        />
                      ))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {practice > 0 && (
            <p className="nb-row nb-wrap nb-center-y nb-m0">
              <span className="nb-muted">
                {t("review.bankText", { n: t.num(practice) })}
              </span>
              <Link
                href={t.href("/words")}
                className="nb-btn nb-btn-ok nb-w-auto"
              >
                <Icon name="box" size={22} /> {t("review.toBank")}
              </Link>
            </p>
          )}
        </section>
      )}

      {stages.map((st, si) => {
        const pal = catalog.palette[si % catalog.palette.length] ?? "yellow";
        const pages = st.units.flatMap((u) => u.pages);
        const open = !folded.has(st.position);
        const list = `nb-cards-list-${st.position}`;
        return (
          <section
            key={st.position}
            className="nb-cards-stage"
            aria-labelledby={`nb-cards-stage-${st.position}`}
          >
            <div className="nb-row">
              {/* The stage's colour as a mark (its title names it): a number here would clash with the unit's own. */}
              <Ribbon
                colour={st.tagToken ?? "color.purple.deep"}
                aria-hidden="true"
              >
                <Icon
                  name="book"
                  size={20}
                  colours={{ fill: "color.surface", line: "color.surface" }}
                />
              </Ribbon>
              {/* Each unit folds away behind its heading's button, which says whether it is open. */}
              <h2
                id={`nb-cards-stage-${st.position}`}
                className="nb-stage-title"
              >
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
                              <img
                                className="nb-scan-thumb"
                                src={pageScan(p.bookPage, true)!}
                                alt=""
                                loading="lazy"
                              />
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
                              <Icon name="book" size={16} />{" "}
                              {t("cards.rulesTag")}
                            </Tag>
                          )}
                          {record && record.stars > 0 && (
                            <span
                              className="nb-cards-row-stars"
                              role="img"
                              aria-label={t("cards.stars", { n: record.stars })}
                            >
                              {[0, 1, 2].map((i) => (
                                <Icon
                                  key={i}
                                  name="star"
                                  size={18}
                                  tone={i < record.stars ? undefined : "gray"}
                                />
                              ))}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="nb-cards-row-title">
                        {t("cards.pageName", { page: t.num(p.bookPage) })}
                      </span>
                      <span className="nb-cards-row-sub" lang="ar">
                        {p.title}
                      </span>
                      {done && (
                        <span className="nb-sr-only">
                          {t("cards.pageDone")}
                        </span>
                      )}
                      <span className="nb-cards-row-foot">
                        <span>
                          {p.drillable > 0
                            ? t("cards.count", { n: p.drillable })
                            : t("cards.wholePage")}
                        </span>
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
