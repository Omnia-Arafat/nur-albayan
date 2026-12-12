"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { Companion } from "@/components/app/farida";
import { Avatar } from "@/components/app/header";
import { useDir, useShortcuts, GradePair } from "@/components/app/keys";
import { ReportIssue } from "@/components/app/report-issue";
import { Celebrate } from "@/components/book/celebrate";
import { Dropdown, Seg, Switch } from "@/components/book/controls";
import { NumberNav } from "@/components/book/number-nav";
import { PraiseBar } from "@/components/book/praise";
import { Dua } from "@/components/book/dua";
import { Icon } from "@/components/book/icon";
import { Meter, Num, Ribbon, Tag } from "@/components/book/parts";
import { RuleSlideView } from "@/components/book/rule-slide";
import { PenArea } from "@/components/book/pen";
import { NurPageView } from "@/components/book/nur";
import { PageNumber, ShareButton } from "@/components/book/page-number";
import { PageScanTile } from "@/components/book/page-scan";
import { PageNote } from "@/components/staff/note-box";
import { Dialog } from "@/components/book/dialog";
import { useTurnBack } from "@/components/book/turn";
import { BigWord, pillVars, spoken, wordName } from "@/components/book/word";
import type { RuleSlide } from "@/modules/content/rules";
import type { Lesson } from "@/modules/content/service";
import { ariaKeys } from "@/modules/keyboard/keys";
import { active } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";
import { hasShapes } from "@/modules/shapes/shapes";

import { useCardSession, useLessonSetting } from "./card-session";
import { NoteText, SectionView } from "./page-view";
import { HomeworkAssign } from "./homework-assign";
import { Result } from "./result";

type Stage = "menu" | "page" | "rules" | "deck";

/**
 * One page in the cards view, in the original interactive pages' order: a menu (rules, the challenge, word
 * games), the page's rules one at a time, then the challenge card by card with a bar for the score, the
 * learner, the page and the card. Grading, breaks and the summary are the book view's own (useCardSession).
 */
/** A card's name in the card list: its text, or the first words of a long passage. */
const cardName = (segments: { text: string; cellBreakAfter?: boolean }[], kind?: string) => {
  const words = wordName(segments, kind).split(/\s+/);
  return words.length > 5 ? `${words.slice(0, 4).join(" ")} …` : words.join(" ");
};

export function CardsLesson({
  lesson,
  slides,
  prev,
  next,
  startOnPage = false,
  homework,
}: {
  lesson: Lesson;
  /** Open on the full page instead of the menu (a shared page link). */
  startOnPage?: boolean;
  /** The original book's rule slides for this page (seed/rules), shown before the page's own rule sections. */
  slides: RuleSlide[];
  prev: number | null;
  next: number | null;
  /** Opened from a homework link: only this page and its challenge, for a learner with no account. */
  homework?: { token: string; student: string };
}) {
  const { catalog, lessons, locale } = useApp();
  const t = useT();
  const router = useRouter();
  const dir = useDir();
  const me = active(useDevice());
  const setting = useLessonSetting();
  // A page with no words to read (an introduction) opens on the page itself.
  // A homework has no menu: the page itself is its home, with the challenge one button away.
  const home: Stage = homework ? "page" : "menu";
  const [stage, setStage] = useState<Stage>(() =>
    !homework &&
    !startOnPage &&
    lesson.sections.some((x) => x.kind !== "rule_definition" && x.items.some((it) => it.isDrillable))
      ? "menu"
      : "page",
  );
  const [breaksOn, setBreaksOn] = useState(() => setting<boolean>("games.breaksEnabled", true) !== false);
  const session = useCardSession(lesson, {
    running: stage === "deck",
    breaksOn,
  });
  const { cards, card, i, toCard, reads, result, grade, timed, left, cheer, burst, celebrate } = session;
  // A break first shows how the reading went so far and offers the game; it is played only on "play".
  const [playingAt, setPlayingAt] = useState(-1);
  // A short review of the cards read wrong so far in this challenge; it does not change the challenge's grades.
  const [drill, setDrill] = useState<{ queue: string[]; right: number } | null>(null);
  const missedNow = reads.filter((r) => r.result !== "correct").map((r) => r.itemId);
  const drillCard = drill?.queue.length ? cards.find((c) => c.it.id === drill.queue[0]) : undefined;
  const drillGrade = (res: "correct" | "wrong") => {
    if (!drill || !drillCard) return;
    const [head, ...rest] = drill.queue;
    // A miss goes back to the end of the review, as the old remediation did, until it is read right.
    setDrill(res === "correct" ? { queue: rest, right: drill.right + 1 } : { ...drill, queue: [...rest, head] });
  };
  const rightSoFar = reads.filter((r) => r.result === "correct").length;
  const share = reads.length ? rightSoFar / reads.length : 0;
  const breakStars = Math.max(1, Math.round(share * 5));
  const breakMood = share >= 0.9 ? "great" : share >= 0.6 ? "good" : "practice";
  const breakMeta = session.breakGames.find((g) => g.key === (session.breakGame ?? session.breakGames[0]?.key));
  const rules: (
    | { kind: "slide"; key: string; slide: RuleSlide }
    | { kind: "section"; key: string; section: Lesson["sections"][number] }
  )[] = [
    ...slides.map((slide, k) => ({ kind: "slide" as const, key: `slide-${k}`, slide })),
    ...lesson.sections
      .filter((s) => s.kind === "rule_definition" && s.items.length > 0)
      .map((section) => ({ kind: "section" as const, key: `section-${section.id}`, section })),
  ];
  const [rule, setRule] = useState(0);
  const step = rules[rule];
  const ruleBack = useTurnBack(rule);
  const cardBack = useTurnBack(i);

  // The card's kind (golden, speed, danger) and what it is worth, from the scoring profile.
  const kind = card?.it.cardType ?? "normal";
  const worth = catalog.scoring?.cardTypes[kind];
  const noPenalty = setting<boolean>("lesson.noPenalty", false) === true;
  // The speed timer in tenths of a second, in the locale's digits (9.9, ٩٫٩).
  const seconds = new Intl.NumberFormat(`${locale.code}-u-nu-${locale.numberingSystem}`, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(session.tenths / 10);

  // Leaving a challenge half read asks first: keep what was read, leave without it, or go on reading.
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const busy = stage === "deck" && reads.length > 0 && !result;
  const guard = (go: () => void) => (busy ? setLeaving(() => go) : go());
  const guardLink = (href: string) => (e: React.MouseEvent) => {
    if (!busy) return;
    e.preventDefault();
    setLeaving(() => () => router.push(href));
  };
  useEffect(() => {
    if (!busy) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [busy]);

  // A homework is done the first time its challenge ends with a result; the teacher sees when.
  const doneSent = useRef(false);
  useEffect(() => {
    if (!homework || !result || doneSent.current) return;
    doneSent.current = true;
    void fetch(`/api/v1/homework/${homework.token}/done`, { method: "POST" }).catch(() => {
      doneSent.current = false;
    });
  }, [homework, result]);

  // The class timer ran out and the teacher asked for the activity to end: the challenge ends with what was read.
  const timeUp = useRef<() => void>(() => {});
  useEffect(() => {
    timeUp.current = () => {
      if (stage !== "deck" || result) return;
      if (reads.length) session.finishEarly();
      else {
        session.restart();
        setStage(home);
      }
    };
  });
  useEffect(() => {
    const on = (e: Event) => {
      e.preventDefault();
      timeUp.current();
    };
    window.addEventListener("nb-time-up", on);
    return () => window.removeEventListener("nb-time-up", on);
  }, []);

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
  // Closing the leave question gives the card the focus back too (not the link that opened it).
  useEffect(() => {
    if (stage === "deck" && !leaving && !document.activeElement?.closest(".nb-numnav"))
      deck.current?.focus({ preventScroll: true });
  }, [stage, i, leaving]);

  // Each new card says its word, and only its word: the card's number, its kind and the score stay on the page for
  // whoever looks for them. A reader's focus stays on the card's region, which is not read again by itself.
  const sayCard = useEffectEvent(() => {
    const it = drill ? drillCard?.it : card?.it;
    if (it) announce(spoken(it.segments));
  });
  const cardId = card?.it.id;
  const drillId = drillCard?.it.id;
  const onBreak = session.onBreak;
  useEffect(() => {
    if (stage === "deck" && !onBreak) sayCard();
  }, [stage, i, cardId, drillId, onBreak]);

  const pages = lessons;
  // A typed page opens that page, or the nearest one there is.
  const openPage = (n: number) => {
    if (!pages.length) return;
    const near = pages.reduce((a, b) => (Math.abs(b.bookPage - n) < Math.abs(a.bookPage - n) ? b : a)).bookPage;
    if (near !== lesson.bookPage) router.push(t.href(`/cards/${near}`));
  };
  const start = () => {
    session.restart();
    setStage("deck");
  };
  const toMenu = () => {
    session.restart();
    setStage(home);
  };

  type Section = "menu" | "page" | "rules" | "deck" | "games";
  const sections: { value: Section; label: string; icon: string; hint?: string }[] = [
    { value: "menu", label: t("cards.menu"), icon: "grid-3" },
    { value: "page", label: t("cards.fullPage"), icon: "book", hint: t("cards.fullPageHint") },
    ...(rules.length
      ? [
          {
            value: "rules" as const,
            label: t("cards.rules"),
            icon: "book",
            hint: t("cards.ruleCount", { n: rules.length }),
          },
        ]
      : []),
    ...(cards.length
      ? [
          {
            value: "deck" as const,
            label: t("cards.challenge"),
            icon: "flag",
            hint: t("cards.count", { n: cards.length }),
          },
        ]
      : []),
    ...(cards.length
      ? [{ value: "games" as const, label: t("lesson.wordGames"), icon: "wheel", hint: t("cards.gamesHint") }]
      : []),
  ];
  const inDeck = stage === "deck" && !session.onBreak && cards.length > 0;
  const goSection = (v: Section) => {
    if (v === "games") router.push(t.href(`/games?page=${lesson.bookPage}`));
    else if (v === "menu") toMenu();
    else if (v === "page") {
      session.restart();
      setStage("page");
    } else if (v === "rules") {
      setRule(0);
      setStage("rules");
    } else if (stage !== "deck") start();
  };

  // The page's own parts, shown while the printed page is being drawn (or when it has no drawing).
  const printed = (
    <>
      {lesson.subtitle && <p className="nb-sub">{lesson.subtitle}</p>}
      {lesson.sections.map((x) => (
        <SectionView key={x.id} section={x} palette={catalog.palette} />
      ))}
    </>
  );
  // The guidance printed at the foot of the book page, for the teacher and the parents.
  const guidance = lesson.teacherNote ? (
    <section className="nb-card nb-cards-guidance" style={pillVars("yellow")} aria-label={t("cards.guidance")}>
      <h2 className="nb-h3 nb-m0">
        <Icon name="bulb" size={22} /> {t("cards.guidance")}
      </h2>
      {locale.code !== "ar" && <p className="nb-muted nb-m0">{t("cards.guidanceArabic")}</p>}
      <div className="nb-note" dir="rtl" lang="ar">
        <NoteText text={lesson.teacherNote} />
      </div>
    </section>
  ) : null;

  useShortcuts(
    result || session.onBreak
      ? {}
      : drill
        ? {
            "cards.right": () => drillGrade("correct"),
            "cards.again": () => drillGrade("wrong"),
            "cards.back": () => setDrill(null),
          }
        : stage === "deck"
          ? {
              "cards.right": () => grade("correct"),
              "cards.again": () => grade("wrong"),
              "cards.back": () => guard(toMenu),
              "book.next": () => toCard(i + 1),
              "book.prev": () => toCard(i - 1),
              "book.first": () => toCard(0),
              "book.last": () => toCard(cards.length - 1),
            }
          : stage === "page"
            ? {
                "cards.back": () => setStage(home),
                "book.next": () => next !== null && router.push(t.href(`/cards/${next}`)),
                "book.prev": () => prev !== null && router.push(t.href(`/cards/${prev}`)),
              }
            : stage === "rules"
              ? {
                  "book.next": () => (rule + 1 < rules.length ? setRule(rule + 1) : start()),
                  "book.prev": () => setRule(Math.max(0, rule - 1)),
                  "cards.back": () => setStage(home),
                }
              : {
                  "book.next": () => next !== null && router.push(t.href(`/cards/${next}`)),
                  "book.prev": () => prev !== null && router.push(t.href(`/cards/${prev}`)),
                },
    // One-key shortcuts act only where they belong: on the card while reading (so a screen reader's keys on
    // another control never grade a card), and on the lesson itself elsewhere.
    () => {
      const at = document.activeElement;
      if (stage === "deck") return Boolean(at?.closest(".nb-cards-deck"));
      return !at || at === document.body || Boolean(at.closest("main"));
    },
  );

  if (result)
    return (
      <>
        {celebrate && <Celebrate burst={-1} big />}
        <Result
          lesson={lesson}
          data={result}
          next={homework ? null : next}
          onAgain={start}
          base="/cards"
          homework={Boolean(homework)}
        />
      </>
    );

  return (
    <main
      className={`nb-page nb-lesson nb-focus nb-cards-lesson${stage === "deck" && !session.onBreak ? " nb-cards-play" : ""}`}
    >
      {/* The menu and the full page show the lesson's title as their heading; the other stages name it here. */}
      {stage !== "menu" && stage !== "page" && (
        <h1 className="nb-sr-only" lang="ar">
          {lesson.title}
        </h1>
      )}
      {/* The lesson bar: back to every lesson, score, learner, the page box and (in the challenge) the card box. */}
      <header className="nb-cards-bar">
        {/* A slim navbar: back, then previous / page box / next, then (in the challenge) the card menu, score, praise, report and the learner. */}
        <nav className="nb-cards-nav" aria-label={t("cards.nav")}>
          {/* Back one step: from the page's menu to every lesson, from anything else to the page's menu. */}
          {homework && stage === "page" ? null : stage === "menu" ? (
            <Link
              href={t.href("/cards")}
              onClick={guardLink(t.href("/cards"))}
              className="nb-cards-icon-btn nb-cards-back nb-tr-press"
              aria-label={t("cards.backToAll")}
            >
              <Icon name="back" size={22} tone="lavender" />
              <span className="nb-cards-back-label" aria-hidden="true">
                {t("cards.backBtn")}
              </span>
            </Link>
          ) : (
            <button
              type="button"
              className="nb-cards-icon-btn nb-cards-back nb-tr-press"
              aria-label={t(homework ? "homework.backToPage" : "cards.backToMenu")}
              onClick={() => (stage === "deck" ? guard(toMenu) : setStage(home))}
            >
              <Icon name="back" size={22} tone="lavender" />
              <span className="nb-cards-back-label" aria-hidden="true">
                {t("cards.backBtn")}
              </span>
            </button>
          )}
          {!homework && (
            <NumberNav
              id="nb-cards-page"
              label={t("lesson.navPage")}
              value={lesson.bookPage}
              total={t("lesson.navOf", { total: pages.at(-1)?.bookPage ?? lesson.bookPage })}
              onGo={(n) => guard(() => openPage(n))}
              onPrev={prev !== null ? () => guard(() => router.push(t.href(`/cards/${prev}`))) : null}
              onNext={next !== null ? () => guard(() => router.push(t.href(`/cards/${next}`))) : null}
              prevLabel={t("lesson.prev")}
              nextLabel={t("lesson.next")}
            />
          )}
          {/* No section menu here: the page's own menu lists the same choices, and back returns to it. */}
          {inDeck && (
            <Dropdown
              label={t("lesson.navCard")}
              className="nb-cards-card-menu"
              title={card ? cardName(card.it.segments, card.kind) : undefined}
              trigger={
                <b>
                  {t("cards.cardN", { n: t.num(i + 1), word: "\u0000" })
                    .split("\u0000")
                    .flatMap((part, k) =>
                      k
                        ? [
                            <bdi key={k} dir="rtl" lang="ar">
                              {card ? cardName(card.it.segments, card.kind) : ""}
                            </bdi>,
                            part,
                          ]
                        : [part],
                    )}
                </b>
              }
              groups={[
                ...(missedNow.length
                  ? [
                      {
                        items: [
                          {
                            key: "drill",
                            label: t("cards.drill.menu", { n: t.num(missedNow.length) }),
                            icon: <Icon name="review" size={22} tone="peach" />,
                            current: drill !== null,
                            onSelect: () => setDrill({ queue: missedNow, right: 0 }),
                          },
                        ],
                      },
                    ]
                  : []),
                {
                  items: cards.map((c, k) => ({
                    key: `card-${k}`,
                    label: cardName(c.it.segments, c.kind),
                    hint: t("cards.cardOnly", { n: t.num(k + 1) }),
                    current: !drill && k === i,
                    onSelect: () => {
                      setDrill(null);
                      toCard(k);
                    },
                  })),
                },
                // The lesson's other sections (its menu, the full page, the games), so the bar keeps one menu.
                // A homework has only its page and challenge: back returns to the page.
                ...(homework
                  ? []
                  : [
                      {
                        title: t("cards.section"),
                        items: sections
                          .filter((x) => x.value !== "deck")
                          .map((x) => ({
                            key: `section-${x.value}`,
                            label: x.label,
                            hint: x.hint,
                            icon: <Icon name={x.icon} size={22} />,
                            onSelect: () => guard(() => goSection(x.value)),
                          })),
                      },
                    ]),
              ]}
            />
          )}
          <div className="nb-cards-tools">
            {/* Not a live region: the score would be read after every card. It is said once, on the result. */}
            <span className="nb-cards-score">
              <Icon name="star" size={18} />
              <span className="nb-cards-score-label">{t("cards.score")}</span>
              <span className="nb-sr-only">{t("a11y.sep")}</span>
              <b>
                <Num n={session.points} />
              </b>
            </span>
            {!homework && <PraiseBar />}
          </div>
          {!homework && <ReportIssue className="nb-cards-icon-btn nb-cards-report" />}
          {!homework && (
            <Link
              href={t.href("/profile")}
              onClick={guardLink(t.href("/profile"))}
              className="nb-cards-me nb-tr-press"
              aria-label={me?.name ?? t("profile.chip")}
              title={me?.name ?? t("profile.chip")}
            >
              <Avatar profile={me} />
            </Link>
          )}
        </nav>
        {stage === "deck" && cards.length > 0 && (
          <Meter
            value={reads.length / cards.length}
            label={t("cards.readOf", { n: reads.length, total: cards.length })}
          />
        )}
      </header>

      {stage === "menu" && (
        <section className="nb-cards-menu nb-anim-rise" aria-labelledby="nb-cards-title">
          <div className="nb-cards-menu-side">
            <div className="nb-card nb-cards-intro" style={pillVars("lavender")}>
              <div className="nb-row nb-cards-menu-tags" dir="rtl" lang="ar">
                {lesson.unitTag && <Ribbon colour="color.purple.deep">{lesson.unitTag}</Ribbon>}
                {lesson.lessonTag && <Ribbon colour="color.tag.lesson">{lesson.lessonTag}</Ribbon>}
              </div>
              <h1 id="nb-cards-title" className="nb-h1 nb-m0" lang="ar">
                {lesson.title}
              </h1>
              {lesson.subtitle && (
                <p className="nb-sub nb-m0" lang="ar">
                  {lesson.subtitle}
                </p>
              )}
              <div className="nb-row nb-cards-intro-tags">
                <Tag palette="sky">{t("cards.count", { n: cards.length })}</Tag>
                {rules.length > 0 && <Tag palette="peach">{t("cards.ruleCount", { n: rules.length })}</Tag>}
              </div>
              <Dua />
            </div>
            {guidance}
          </div>

          <div className="nb-cards-tiles" role="group" aria-label={t("cards.menu")}>
            <button
              type="button"
              className="nb-cards-tile nb-cards-tile-page nb-tr-press"
              style={pillVars("sky")}
              onClick={() => setStage("page")}
            >
              <span className="nb-cards-tile-icon">
                <Icon name="book" size={32} />
              </span>
              <span className="nb-cards-tile-text">
                <b>{t("cards.fullPage")}</b>
                <small>{t("cards.fullPageHint")}</small>
              </span>
            </button>
            {cards.length > 0 && (
              <button
                type="button"
                className="nb-cards-tile nb-cards-tile-main nb-tr-press nb-anim-shine"
                onClick={start}
              >
                <span className="nb-cards-tile-icon">
                  <Icon name="flag" size={34} colours={{ fill: "color.surface", line: "color.surface" }} />
                </span>
                <span className="nb-cards-tile-text">
                  <b>{t("cards.byCard")}</b>
                  <small>{t("cards.byCardHint", { n: cards.length })}</small>
                </span>
                <Icon name="forward" size={26} colours={{ fill: "color.surface", line: "color.surface" }} />
              </button>
            )}
            {rules.length > 0 && (
              <button
                type="button"
                className="nb-cards-tile nb-cards-tile-rules nb-tr-press"
                style={pillVars("peach")}
                onClick={() => {
                  setRule(0);
                  setStage("rules");
                }}
              >
                <span className="nb-cards-tile-icon">
                  <Icon name="book" size={32} />
                </span>
                <span className="nb-cards-tile-text">
                  <b>{t("cards.rules")}</b>
                  <small>{t("cards.ruleCount", { n: rules.length })}</small>
                </span>
              </button>
            )}
            {cards.length > 0 && (
              <Link
                href={t.href(`/games?page=${lesson.bookPage}`)}
                className="nb-cards-tile nb-cards-tile-games nb-tr-press"
                style={pillVars("yellow")}
              >
                <span className="nb-cards-tile-icon">
                  <Icon name="wheel" size={32} />
                </span>
                <span className="nb-cards-tile-text">
                  <b>{t("lesson.wordGames")}</b>
                  <small>{t("cards.gamesHint")}</small>
                </span>
              </Link>
            )}
            {cards.length > 0 && (
              <Link
                href={t.href(`/cards/${lesson.bookPage}/worksheet`)}
                className="nb-cards-tile nb-cards-tile-sheet nb-tr-press"
                style={pillVars("sky")}
              >
                <span className="nb-cards-tile-icon">
                  <Icon name="sheet" size={32} />
                </span>
                <span className="nb-cards-tile-text">
                  <b>{t("sheet.title")}</b>
                  <small>{t("sheet.hint")}</small>
                </span>
              </Link>
            )}
            <PageScanTile page={lesson.bookPage} />
            {hasShapes(lesson.bookPage) && (
              <Link
                href={t.href(`/cards/${lesson.bookPage}/shapes`)}
                className="nb-cards-tile nb-cards-tile-shapes nb-tr-press"
                style={pillVars("pink")}
              >
                <span className="nb-cards-tile-icon">
                  <Icon name="text" size={32} />
                </span>
                <span className="nb-cards-tile-text">
                  <b>{t("shapes.title")}</b>
                  <small>{t("shapes.hint")}</small>
                </span>
              </Link>
            )}
            <div className="nb-cards-tile nb-cards-tile-switch" style={pillVars("lime")}>
              <span className="nb-cards-tile-icon">
                <Icon name="cards" size={32} />
              </span>
              <Switch label={t("cards.breaks")} checked={breaksOn} onChange={setBreaksOn} />
            </div>
            <HomeworkAssign bookPage={lesson.bookPage} />
          </div>
        </section>
      )}

      {stage === "page" && (
        <section className="nb-cards-page nb-anim-rise" aria-label={t("lesson.pageTag", { page: lesson.bookPage })}>
          <div className="nb-card">
            {homework && (
              <div className="nb-homework-head">
                <p className="nb-m0">
                  <b>{t("homework.for", { name: homework.student })}</b>
                  <br />
                  {t("homework.howTo")}
                </p>
                {cards.length > 0 && (
                  <button type="button" className="nb-btn nb-btn-ok nb-w-auto" onClick={start}>
                    <Icon name="flag" size={22} colours={{ fill: "color.surface", line: "color.surface" }} />
                    {t("homework.start")}
                  </button>
                )}
              </div>
            )}
            {!homework && <Dua />}
            <div className="nb-spread">
              <PageNumber page={lesson.bookPage} />
              {!homework && <ShareButton page={lesson.bookPage} />}
            </div>
            {/* The printed page reads right to left whatever the app's language. */}
            <PenArea key={lesson.bookPage} page={String(lesson.bookPage)}>
              <div className="nb-book" dir="rtl" lang="ar">
                {lesson.nurPage ? (
                  <>
                    <h1 className="nb-sr-only">{lesson.title}</h1>
                    <NurPageView page={lesson.nurPage}>{printed}</NurPageView>
                  </>
                ) : (
                  <>
                    <h1 className="nb-h1">{lesson.title}</h1>
                    {printed}
                  </>
                )}
              </div>
            </PenArea>
          </div>
          {!lesson.nurPage && guidance}
          <PageNote bookPage={lesson.bookPage} />
        </section>
      )}

      {stage === "rules" && step && (
        <section className="nb-cards-rules nb-anim-rise" aria-label={t("cards.rules")}>
          <Tag palette="lavender">
            <span aria-live="polite">{t("cards.ruleOf", { n: rule + 1, total: rules.length })}</span>
          </Tag>
          <div className="nb-cards-dots" aria-hidden="true">
            {rules.map((r, k) => (
              <span key={r.key} data-on={k <= rule ? "" : undefined} />
            ))}
          </div>
          {step.kind === "slide" ? (
            <div
              key={step.key}
              className="nb-card nb-cards-rule nb-anim-turn"
              data-back={ruleBack ? "" : undefined}
              style={pillVars("peach")}
            >
              <RuleSlideView slide={step.slide} />
            </div>
          ) : (
            <div
              key={step.key}
              className="nb-card nb-cards-rule nb-anim-turn"
              data-back={ruleBack ? "" : undefined}
              dir="rtl"
              lang="ar"
            >
              <SectionView section={step.section} palette={catalog.palette} />
            </div>
          )}
          <div className="nb-focus-btns nb-cards-rule-btns">
            {rule > 0 ? (
              <button type="button" className="nb-btn nb-btn-soft nb-btn-big" onClick={() => setRule(rule - 1)}>
                <Icon name="back" size={22} tone="lavender" /> {t("cards.rulePrev")}
              </button>
            ) : null}
            {rule + 1 < rules.length ? (
              <button type="button" className="nb-btn nb-btn-ok nb-btn-big" onClick={() => setRule(rule + 1)}>
                {t("cards.ruleNext")} <Icon name="forward" size={22} />
              </button>
            ) : (
              <button type="button" className="nb-btn nb-btn-ok nb-btn-big nb-anim-shine nb-cta" onClick={start}>
                {t("cards.start")} <Icon name="forward" size={22} />
              </button>
            )}
          </div>
        </section>
      )}

      {stage === "deck" && session.onBreak && playingAt !== reads.length && (
        <section
          className="nb-card nb-break-intro nb-anim-pop"
          aria-label={t("lesson.breakTitle")}
          style={pillVars("lime")}
        >
          {celebrate && <Celebrate burst={reads.length + 1000} big />}
          <Companion size={88} />
          <span className="nb-break-stars" role="img" aria-label={t("result.stars", { n: t.num(breakStars) })}>
            {Array.from({ length: 5 }, (_, k) => (
              <Icon key={k} name="star" size={30} tone={k < breakStars ? undefined : "gray"} />
            ))}
          </span>
          <h2 className="nb-break-title">{t(`break.mood.${breakMood}`)}</h2>
          <p className="nb-m0">{t("break.intro")}</p>
          {breakMeta && (
            <p className="nb-break-game">
              <Icon name={breakMeta.iconKey ?? "grid-3"} size={30} /> <b>{breakMeta.name}</b>
            </p>
          )}
          <div className="nb-row nb-row-btns nb-center">
            <button type="button" className="nb-btn nb-btn-ok nb-btn-big" onClick={() => setPlayingAt(reads.length)}>
              <Icon
                name={breakMeta?.iconKey ?? "grid-3"}
                size={24}
                colours={{ fill: "color.surface", line: "color.surface" }}
              />{" "}
              {t("break.play")}
            </button>
            <button type="button" className="nb-btn nb-btn-soft nb-btn-big" onClick={session.resume}>
              {t("lesson.continue")} <Icon name="forward" size={22} />
            </button>
          </div>
        </section>
      )}

      {stage === "deck" && session.onBreak && playingAt === reads.length && (
        <section className="nb-card nb-anim-rise nb-break-embed" aria-label={t("lesson.breakTitle")}>
          <div className="nb-spread">
            <div>
              <h2 className="nb-h2">{t("lesson.breakTitle")}</h2>
              <p className="nb-muted nb-m0">{t("lesson.breakText")}</p>
            </div>
            <button type="button" className="nb-btn nb-btn-ok" onClick={session.resume}>
              {t("lesson.continue")} <Icon name="forward" size={22} />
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

      {stage === "deck" && !session.onBreak && drill && (
        <section
          className="nb-cards nb-cards-focus nb-cards-deck nb-cards-drill nb-anim-rise"
          aria-label={t("cards.drill.title")}
        >
          {drillCard ? (
            <>
              <div
                key={`${drillCard.it.id}:${drill.queue.length}:${drill.right}`}
                className="nb-bigcard nb-anim-turn"
                style={{
                  ...pillVars("peach"),
                  fontFamily: drillCard.it.script === "uthmani" ? "var(--nb-font-quran)" : undefined,
                }}
              >
                <span className="nb-bigcard-corner nb-bigcard-count">{t("cards.drill.title")}</span>
                <span className="nb-bigcard-corner nb-bigcard-kind">
                  <Tag palette="peach">
                    <Icon name="review" size={18} tone="peach" />{" "}
                    {t("cards.drill.left", { n: t.num(drill.queue.length) })}
                  </Tag>
                </span>
                <BigWord segments={drillCard.it.segments} card={drillCard.it.card} kind={drillCard.kind} />
              </div>
              <div className="nb-focus-btns">
                <GradePair
                  right={
                    <button
                      type="button"
                      className="nb-btn nb-btn-ok nb-btn-big"
                      aria-keyshortcuts={ariaKeys("cards.right", dir)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => drillGrade("correct")}
                    >
                      <Icon name="check" size={26} colours={{ fill: "color.surface", line: "color.surface" }} />{" "}
                      {t("lesson.right")}
                    </button>
                  }
                  wrong={
                    <button
                      type="button"
                      className="nb-btn nb-btn-again nb-btn-big"
                      aria-keyshortcuts={ariaKeys("cards.again", dir)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => drillGrade("wrong")}
                    >
                      {t("lesson.again")}
                    </button>
                  }
                />
              </div>
            </>
          ) : (
            <div className="nb-band nb-center nb-anim-pop" role="status" style={pillVars("lime")}>
              {celebrate && <Celebrate burst={drill.right + 2000} />}
              <Icon name="crown" size={40} />
              <b>{t("cards.drill.done", { n: t.num(drill.right) })}</b>
            </div>
          )}
          <button type="button" className="nb-btn nb-btn-soft nb-drill-back" onClick={() => setDrill(null)}>
            {t("cards.drill.back", { n: t.num(i + 1) })} <Icon name="forward" size={20} />
          </button>
        </section>
      )}

      {stage === "deck" && !session.onBreak && !drill && card && (
        <section
          ref={deck}
          tabIndex={-1}
          className="nb-cards nb-cards-focus nb-cards-deck nb-anim-rise"
          aria-label={t("lesson.cards")}
        >
          {/* The card fills the screen between the bar and the buttons. Its corners carry where the child is in
              the deck and what kind of card this is (with the speed countdown), so nothing above it moves the card;
              the arrows to the previous and next example sit over its sides. */}
          <div className="nb-bigcard-row">
            <button
              type="button"
              className="nb-bigcard-arrow nb-bigcard-prev nb-tr-press"
              aria-label={t("lesson.prevCard")}
              title={t("lesson.prevCard")}
              disabled={i === 0}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toCard(i - 1)}
            >
              <Icon name="back" size={30} tone="lavender" />
            </button>
            <div
              key={card.it.id}
              className="nb-bigcard nb-anim-turn"
              data-back={cardBack ? "" : undefined}
              data-kind={kind === "normal" ? undefined : kind}
              style={{
                ...pillVars(card.palette),
                fontFamily: card.it.script === "uthmani" ? "var(--nb-font-quran)" : undefined,
              }}
            >
              <span className="nb-bigcard-corner nb-bigcard-count">
                {t("cards.progress", { n: i + 1, total: cards.length })}
              </span>
              <span className="nb-bigcard-corner nb-bigcard-kind">
                {kind === "speed" && (
                  <Tag palette="sky">
                    <Icon name="timer" size={18} tone="sky" /> {t("cards.kind.speed")}
                  </Tag>
                )}
                {kind === "golden" && (
                  <Tag palette="yellow">
                    <Icon name="star" size={18} /> {t("cards.kind.golden", { n: worth?.correct ?? 0 })}
                  </Tag>
                )}
                {kind === "danger" && (
                  <Tag palette="salmon">
                    <Icon name="warning" size={18} tone="salmon" />{" "}
                    {noPenalty
                      ? t("cards.kind.dangerSoft")
                      : t("cards.kind.danger", { n: Math.abs(worth?.wrong ?? 0) })}
                  </Tag>
                )}
                {session.timed && (
                  <span
                    className="nb-cards-timer"
                    role="timer"
                    data-late={session.left > 0 ? undefined : ""}
                    aria-label={session.left > 0 ? t("lesson.timeLeft", { n: session.left }) : t("lesson.late")}
                  >
                    <Icon name="timer" size={18} />
                    {/* Once the time is up the badge keeps its colour; the strip at the card's foot says so. */}
                    {session.left > 0 && <b>{t("cards.seconds", { s: seconds })}</b>}
                  </span>
                )}
              </span>
              <BigWord segments={card.it.segments} card={card.it.card} kind={card.kind} />
              {timed && left <= 0 && (
                <p className="nb-late-note nb-anim-pop" role="status">
                  <Icon name="timer" size={20} tone="salmon" />{" "}
                  {t("cards.lateNote", { n: worth?.lateCorrect ?? worth?.correct ?? 0 })}
                </p>
              )}
            </div>
            <button
              type="button"
              className="nb-bigcard-arrow nb-bigcard-next nb-tr-press"
              aria-label={t("lesson.nextCard")}
              title={t("lesson.nextCard")}
              disabled={i + 1 >= cards.length}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toCard(i + 1)}
            >
              <Icon name="forward" size={30} tone="lavender" />
            </button>
            {/* The last praise: a pill over the card's top edge that stays until the next answer. */}
            <span className="nb-bigcard-praise" role="status">
              {cheer && (
                <span key={reads.length} className="nb-praise-pill nb-anim-pop">
                  <Icon name="star" size={24} /> {cheer}
                </span>
              )}
            </span>
          </div>
          {celebrate && burst > 0 && <Celebrate burst={burst} />}
          <div className="nb-focus-btns">
            <GradePair
              right={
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
              }
              wrong={
                <button
                  type="button"
                  className="nb-btn nb-btn-again nb-btn-big"
                  aria-keyshortcuts={ariaKeys("cards.again", dir)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => grade("wrong")}
                >
                  {t("lesson.again")}
                </button>
              }
            />
          </div>
        </section>
      )}

      {leaving && (
        <Dialog
          title={t("cards.exit.title")}
          icon="flag"
          tone="peach"
          onClose={() => setLeaving(null)}
          actions={
            <>
              <button
                type="button"
                className="nb-btn nb-btn-ok"
                onClick={() => {
                  setLeaving(null);
                  session.finishEarly();
                }}
              >
                <Icon name="check" size={22} colours={{ fill: "color.surface", line: "color.surface" }} />{" "}
                {t("cards.exit.save")}
              </button>
              <button
                type="button"
                className="nb-btn nb-btn-soft"
                onClick={() => {
                  const go = leaving;
                  setLeaving(null);
                  go();
                }}
              >
                {t("cards.exit.discard")}
              </button>
              <button type="button" className="nb-btn nb-btn-quiet" onClick={() => setLeaving(null)}>
                {t("cards.exit.resume")}
              </button>
            </>
          }
        >
          <p className="nb-m0">{t("cards.exit.text", { n: reads.length, total: cards.length })}</p>
        </Dialog>
      )}
    </main>
  );
}
