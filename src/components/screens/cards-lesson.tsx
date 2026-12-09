"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { Avatar } from "@/components/app/header";
import { useDir, useShortcuts } from "@/components/app/keys";
import { Celebrate } from "@/components/book/celebrate";
import { Seg, Select, Switch } from "@/components/book/controls";
import { PraiseBar } from "@/components/book/praise";
import { Dua } from "@/components/book/dua";
import { Icon } from "@/components/book/icon";
import { NumberNav } from "@/components/book/number-nav";
import { Meter, Ribbon, Tag } from "@/components/book/parts";
import { ViewSwitch } from "@/components/book/view-switch";
import { BigWord, pillVars } from "@/components/book/word";
import type { Lesson } from "@/modules/content/service";
import { ariaKeys } from "@/modules/keyboard/keys";
import { active } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

import { useCardSession, useLessonSetting } from "./card-session";
import { SectionView } from "./page-view";
import { Result } from "./result";

type Stage = "menu" | "rules" | "deck";

/**
 * One page in the cards view, in the original interactive pages' order: a menu (rules, the challenge, word
 * games), the page's rules one at a time, then the challenge card by card with a bar for the score, the
 * learner, the page and the card. Grading, breaks and the summary are the book view's own (useCardSession).
 */
export function CardsLesson({ lesson, prev, next }: { lesson: Lesson; prev: number | null; next: number | null }) {
  const { catalog, lessons } = useApp();
  const t = useT();
  const router = useRouter();
  const dir = useDir();
  const me = active(useDevice());
  const setting = useLessonSetting();
  const [stage, setStage] = useState<Stage>("menu");
  const [breaksOn, setBreaksOn] = useState(() => setting<boolean>("games.breaksEnabled", true) !== false);
  const session = useCardSession(lesson, {
    running: stage === "deck",
    breaksOn,
  });
  const { cards, card, i, toCard, reads, result, grade, timed, left, cheer, burst, celebrate } = session;
  const rules = lesson.sections.filter((s) => s.kind === "rule_definition" && s.items.length > 0);
  const [rule, setRule] = useState(0);

  // Like the original pages, the lesson is its own screen: the site header steps aside for the lesson bar.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.focus = "cards";
    return () => {
      delete root.dataset.focus;
    };
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [stage, session.onBreak, result]);

  // The card keeps the keyboard focus, so Enter and space grade it instead of pressing the last button clicked.
  const deck = useRef<HTMLElement>(null);
  useEffect(() => {
    if (stage === "deck" && !document.activeElement?.closest(".nb-numnav"))
      deck.current?.focus({ preventScroll: true });
  }, [stage, i]);

  const pages = lessons.filter((l) => l.drillable > 0).map((l) => l.bookPage);
  const lastPage = pages.at(-1) ?? lesson.bookPage;
  // A typed page with no cards opens the nearest one that has them.
  const openPage = (n: number) => {
    if (!pages.length) return;
    const near = pages.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
    if (near !== lesson.bookPage) router.push(t.href(`/cards/${near}`));
  };
  const start = () => {
    session.restart();
    setStage("deck");
  };
  const toMenu = () => {
    session.restart();
    setStage("menu");
  };

  type Section = "menu" | "rules" | "deck" | "games";
  const section: Section = stage;
  const sections: { value: Section; label: string }[] = [
    { value: "menu", label: t("cards.menu") },
    ...(rules.length ? [{ value: "rules" as const, label: t("cards.rules") }] : []),
    ...(cards.length ? [{ value: "deck" as const, label: t("cards.challenge") }] : []),
    ...(cards.length ? [{ value: "games" as const, label: t("lesson.wordGames") }] : []),
  ];
  const goSection = (v: Section) => {
    if (v === "games") router.push(t.href(`/games?page=${lesson.bookPage}`));
    else if (v === "menu") toMenu();
    else if (v === "rules") {
      setRule(0);
      setStage("rules");
    } else if (stage !== "deck") start();
  };

  useShortcuts(
    result || session.onBreak
      ? {}
      : stage === "deck"
        ? {
            "cards.right": () => grade("correct"),
            "cards.again": () => grade("wrong"),
            "cards.back": toMenu,
            "book.next": () => toCard(i + 1),
            "book.prev": () => toCard(i - 1),
            "book.first": () => toCard(0),
            "book.last": () => toCard(cards.length - 1),
          }
        : stage === "rules"
          ? {
              "book.next": () => (rule + 1 < rules.length ? setRule(rule + 1) : start()),
              "book.prev": () => setRule(Math.max(0, rule - 1)),
              "cards.back": () => setStage("menu"),
            }
          : {
              "book.next": () => next !== null && router.push(t.href(`/cards/${next}`)),
              "book.prev": () => prev !== null && router.push(t.href(`/cards/${prev}`)),
            },
  );

  if (result)
    return (
      <>
        {celebrate && <Celebrate burst={-1} big />}
        <Result lesson={lesson} data={result} next={next} onAgain={start} base="/cards" />
      </>
    );

  return (
    <main className="nb-page nb-lesson nb-focus nb-cards-lesson">
      {/* The lesson bar: back to every lesson, score, learner, the page box and (in the challenge) the card box. */}
      <header className="nb-cards-bar">
        {/* A clean navbar: home, the section (and in the challenge, the card) in the middle, the page box. */}
        <nav className="nb-cards-nav" aria-label={t("cards.nav")}>
          <Link href={t.href("/cards")} className="nb-cards-icon-btn nb-tr-press" aria-label={t("cards.home")}>
            <Icon name="grid-3" size={24} tone="lavender" />
          </Link>
          <div className="nb-cards-nav-mid">
            <Select label={t("cards.section")} value={section} onChange={goSection} options={sections} />
            {stage === "deck" && !session.onBreak && cards.length > 0 && (
              <Select
                label={t("lesson.navCard")}
                value={String(i)}
                onChange={(v) => toCard(Number(v))}
                options={cards.map((c, k) => ({
                  value: String(k),
                  label: t("cards.cardN", { n: k + 1, word: c.it.segments.map((g) => g.text).join("") }),
                }))}
              />
            )}
          </div>
          <NumberNav
            id="nb-cards-page"
            label={t("lesson.navPage")}
            value={lesson.bookPage}
            total={t("lesson.navOf", { total: lastPage })}
            onGo={openPage}
            onPrev={prev !== null ? () => router.push(t.href(`/cards/${prev}`)) : null}
            onNext={next !== null ? () => router.push(t.href(`/cards/${next}`)) : null}
            prevLabel={t("lesson.prev")}
            nextLabel={t("lesson.next")}
          />
        </nav>
        <div className="nb-cards-sub">
          <span className="nb-cards-score" role="status" aria-live="polite">
            <span>{t("cards.score")}</span>
            <b>{t.num(session.points)}</b>
          </span>
          <Link href={t.href("/profile")} className="nb-cards-who nb-tr-press">
            <Avatar profile={me} />
            <span>{me?.name ?? t("profile.chip")}</span>
          </Link>
          <PraiseBar />
        </div>
        {stage === "deck" && cards.length > 0 && (
          <Meter
            value={reads.length / cards.length}
            label={t("lesson.cardOf", { n: reads.length, total: cards.length })}
          />
        )}
      </header>

      {stage === "menu" && (
        <section className="nb-cards-menu nb-anim-rise" aria-labelledby="nb-cards-title">
          <div className="nb-row nb-cards-menu-tags" dir="rtl" lang="ar">
            {lesson.unitTag && <Ribbon colour="color.purple.deep">{lesson.unitTag}</Ribbon>}
            {lesson.lessonTag && <Ribbon colour="color.tag.lesson">{lesson.lessonTag}</Ribbon>}
          </div>
          <div className="nb-cards-menu-head">
            <h1 id="nb-cards-title" className="nb-h1" lang="ar">
              {lesson.title}
            </h1>
            {lesson.subtitle && (
              <p className="nb-sub nb-m0" lang="ar">
                {lesson.subtitle}
              </p>
            )}
            <Tag palette="lavender">
              {t("lesson.pageTag", { page: lesson.bookPage })} · {t("cards.count", { n: cards.length })}
            </Tag>
          </div>
          <div className="nb-card nb-cards-dua">
            <Dua />
          </div>
          <div className="nb-card nb-cards-breaks" style={pillVars("lime")}>
            <Switch label={t("cards.breaks")} checked={breaksOn} onChange={setBreaksOn} />
          </div>
          <div className="nb-cards-menu-btns" role="group" aria-label={t("cards.menu")}>
            {rules.length > 0 && (
              <button
                type="button"
                className="nb-btn nb-btn-soft nb-btn-big"
                onClick={() => {
                  setRule(0);
                  setStage("rules");
                }}
              >
                <Icon name="book" size={28} /> {t("cards.rules")}
              </button>
            )}
            {cards.length > 0 && (
              <button type="button" className="nb-btn nb-btn-ok nb-btn-big nb-anim-shine nb-cta" onClick={start}>
                <Icon name="flag" size={28} colours={{ fill: "color.surface", line: "color.surface" }} />
                {t("cards.start")}
                <Icon name="next" size={24} className="nb-dir-flip" />
              </button>
            )}
            {cards.length > 0 && (
              <Link href={t.href(`/games?page=${lesson.bookPage}`)} className="nb-btn nb-btn-games nb-btn-big">
                <Icon name="wheel" size={28} /> {t("lesson.wordGames")}
              </Link>
            )}
          </div>
          <ViewSwitch view="cards" page={lesson.bookPage} />
        </section>
      )}

      {stage === "rules" && rules[rule] && (
        <section className="nb-cards-rules nb-anim-rise" aria-label={t("cards.rules")}>
          <Tag palette="lavender">
            <span aria-live="polite">{t("cards.ruleOf", { n: rule + 1, total: rules.length })}</span>
          </Tag>
          <div key={rules[rule].id} className="nb-card nb-cards-rule nb-anim-pop" dir="rtl" lang="ar">
            <SectionView section={rules[rule]} palette={catalog.palette} />
          </div>
          <div className="nb-focus-btns nb-cards-rule-btns">
            {rule > 0 ? (
              <button type="button" className="nb-btn nb-btn-soft nb-btn-big" onClick={() => setRule(rule - 1)}>
                <Icon name="next" size={22} tone="lavender" className="nb-flip nb-dir-flip" /> {t("cards.rulePrev")}
              </button>
            ) : null}
            {rule + 1 < rules.length ? (
              <button type="button" className="nb-btn nb-btn-ok nb-btn-big" onClick={() => setRule(rule + 1)}>
                {t("cards.ruleNext")} <Icon name="next" size={22} className="nb-dir-flip" />
              </button>
            ) : (
              <button type="button" className="nb-btn nb-btn-ok nb-btn-big nb-anim-shine nb-cta" onClick={start}>
                {t("cards.start")} <Icon name="next" size={22} className="nb-dir-flip" />
              </button>
            )}
          </div>
        </section>
      )}

      {stage === "deck" && session.onBreak && (
        <section className="nb-card nb-anim-rise nb-break-embed" aria-label={t("lesson.breakTitle")}>
          <div className="nb-spread">
            <div>
              <h2 className="nb-h2">{t("lesson.breakTitle")}</h2>
              <p className="nb-muted nb-m0">{t("lesson.breakText")}</p>
            </div>
            <button type="button" className="nb-btn nb-btn-ok" onClick={session.resume}>
              {t("lesson.continue")} <Icon name="next" size={22} className="nb-dir-flip" />
            </button>
          </div>
          <Seg
            label={t("games.breaks")}
            value={session.breakGame ?? session.breakGames[0]?.key ?? ""}
            onChange={session.setBreakGame}
            options={session.breakGames.map((g) => ({
              value: g.key,
              label: g.name,
            }))}
          />
          {session.BreakGame && <session.BreakGame key={session.breakGame} from={String(lesson.bookPage)} embedded />}
        </section>
      )}

      {stage === "deck" && !session.onBreak && card && (
        <section
          ref={deck}
          tabIndex={-1}
          className="nb-cards nb-cards-focus nb-cards-deck nb-anim-rise"
          aria-label={t("lesson.cards")}
        >
          <div
            key={card.it.id}
            className="nb-bigcard nb-anim-pop"
            style={{
              ...pillVars(card.palette),
              fontFamily: card.it.script === "uthmani" ? "var(--nb-font-quran)" : undefined,
            }}
          >
            {timed && (
              <span className="nb-bigcard-timer">
                <Tag palette={left > 0 ? "sky" : "salmon"}>
                  <Icon name="timer" size={18} />{" "}
                  {left > 0 ? t("lesson.timeLeft", { n: t.num(left) }) : t("lesson.late")}
                </Tag>
              </span>
            )}
            <BigWord segments={card.it.segments} card={card.it.card} kind={card.kind} />
            {cheer && (
              <span className="nb-cheer-wrap" role="status">
                <span key={reads.length} className="nb-cheer nb-anim-cheer">
                  <Icon name="star" size={40} /> {cheer}
                </span>
              </span>
            )}
          </div>
          {celebrate && burst > 0 && <Celebrate burst={burst} />}
          <div className="nb-focus-btns">
            <button
              type="button"
              className="nb-btn nb-btn-ok nb-btn-big"
              aria-keyshortcuts={ariaKeys("cards.right", dir)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => grade("correct")}
            >
              <Icon name="check" size={26} colours={{ fill: "color.surface", line: "color.surface" }} />{" "}
              {t("lesson.right")}
            </button>
            <button
              type="button"
              className="nb-btn nb-btn-again nb-btn-big"
              aria-keyshortcuts={ariaKeys("cards.again", dir)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => grade("wrong")}
            >
              {t("lesson.again")}
            </button>
          </div>
          {i > 0 && (
            <button type="button" className="nb-btn nb-btn-quiet" onClick={() => toCard(i - 1)}>
              <Icon name="next" size={20} tone="lavender" className="nb-flip nb-dir-flip" /> {t("lesson.prevCard")}
            </button>
          )}
        </section>
      )}
    </main>
  );
}
