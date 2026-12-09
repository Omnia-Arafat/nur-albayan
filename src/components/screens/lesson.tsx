"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { useSound } from "@/components/app/sound";
import { useSpeak } from "@/components/app/speak";
import { useApp, useT } from "@/components/app/app-data";
import { useDir, useShortcuts } from "@/components/app/keys";
import { ariaKeys } from "@/modules/keyboard/keys";
import { ensureProfile } from "@/components/app/profiles";
import { Celebrate } from "@/components/book/celebrate";
import { Seg } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { Dua } from "@/components/book/dua";
import { NumberNav } from "@/components/book/number-nav";
import { PageNumber, ShareButton } from "@/components/book/page-number";
import { Ribbon, Tag } from "@/components/book/parts";
import { NurPageView } from "@/components/book/nur";
import { BigWord, pillVars } from "@/components/book/word";
import type { Lesson } from "@/modules/content/service";
import { PLAYABLE } from "@/modules/games/screens";
import { active, type CardRead, earnedBadges, finishLesson } from "@/modules/progress/local";
import { updateProfile, useDevice } from "@/modules/progress/store";

import { ConnectFour, MemoryMatch, TicTacToe } from "./break-games";
import { NoteText, paletteOf, SectionView } from "./page-view";
import { Result, type ResultData } from "./result";
import { shuffled } from "./word-game";

type Mode = "page" | "cards" | "break";

const BREAKS: Record<string, (p: { from: string; embedded?: boolean }) => React.ReactNode> = {
  xo: TicTacToe,
  connect4: ConnectFour,
  memory: MemoryMatch,
};

/** Pick a cheer by weight. */
function cheerOf(list: { text: string; weight: number }[], seed: number) {
  const total = list.reduce((n, m) => n + m.weight, 0);
  let x = (seed * 9301 + 49297) % 233280;
  x = (x / 233280) * total;
  for (const m of list) if ((x -= m.weight) < 0) return m.text;
  return list[0]?.text ?? "";
}

type Neighbours = {
  prev: number | null;
  next: number | null;
  first: number | null;
  last: number | null;
};

export function LessonPlayer({
  lesson,
  prev,
  next,
  first,
  last,
  startInCards = false,
}: { lesson: Lesson; startInCards?: boolean } & Neighbours) {
  const { catalog, feedback, lessons } = useApp();
  const t = useT();
  const router = useRouter();
  const dir = useDir();
  const device = useDevice();
  const [mode, setMode] = useState<Mode>(startInCards ? "cards" : "page");
  // The teacher or a parent always grades the cards (the user's call, 2026-12-03).
  const grader = "teacher" as const;
  const [i, setI] = useState(0);
  const [reads, setReads] = useState<CardRead[]>([]);
  const [result, setResult] = useState<ResultData | null>(null);
  const rules = catalog.scoring;
  const play = useSound();
  // A learner's own choice on this device wins over the platform default.
  const mine = active(device)?.settings ?? {};
  const setting = <T,>(key: string, fallback: T) => (mine[key] ?? catalog.settings[key] ?? fallback) as T;
  const shuffle = setting<boolean>("lesson.shuffleCards", false) === true;
  const noPenalty = setting("lesson.noPenalty", false);
  const speedSeconds = setting("lesson.speedTimerSeconds", 10);
  const [round, setRound] = useState(1);
  const cards = useMemo(() => {
    const all = lesson.sections.flatMap((s) =>
      s.items
        .map((it, idx) => ({
          it,
          kind: s.kind,
          palette: paletteOf(s, it, idx, catalog.palette),
        }))
        .filter(({ it }) => it.isDrillable && s.kind !== "rule_definition" && s.kind !== "story"),
    );
    return shuffle ? shuffled(all, round) : all;
  }, [lesson, catalog.palette, shuffle, round]);
  // A page with no words to read (an introduction, a rule) has no cards to open on.
  if (mode === "cards" && cards.length === 0) setMode("page");
  // Breaks fall inside the deck (the one at the end is offered on the result screen).
  const breakGames = catalog.games.filter((g) => g.kind === "break" && PLAYABLE.has(g.key) && BREAKS[g.key]);
  const breakAt = setting("games.breaksEnabled", true)
    ? [
        ...new Set(
          setting<number[]>("games.breakPositions", [])
            .map((p) => Math.round(p * cards.length))
            .filter((n) => n > 0 && n < cards.length),
        ),
      ]
    : [];
  const [breakGame, setBreakGame] = useState<string | null>(null);
  const BreakGame = breakGame ? BREAKS[breakGame] : undefined;
  const card = cards[i];
  // The page's subtitle, sections and note with the site's own components.
  const printed = (
    <>
      {lesson.subtitle && <p className="nb-sub">{lesson.subtitle}</p>}
      {lesson.sections.map((s) => (
        <SectionView key={s.id} section={s} palette={catalog.palette} />
      ))}
      {lesson.teacherNote && (
        <div className="nb-note">
          <NoteText text={lesson.teacherNote} />
        </div>
      )}
    </>
  );
  // Right answers in a row at the end of the session (all of them when none was wrong).
  const lastWrong = reads.findLastIndex((r) => r.result !== "correct");
  const streak = reads.length - 1 - lastWrong;
  // Some seeded cheers are empty (they were emoji only); those are skipped.
  const cheers = feedback.filter((f) => f.kind === "correct" && f.text.trim());
  // "Sounds and cheers" covers the confetti too; reduced motion hides it (book.css).
  const celebrate = setting<boolean>("sound.enabled", true) !== false;
  const [burst, setBurst] = useState(0);
  const say = useSpeak();

  // Speed cards count down; a right read after the timer still scores, at the late rate.
  const timed = card?.it.cardType === "speed";
  const [left, setLeft] = useState(speedSeconds);
  const [cardKey, setCardKey] = useState("");
  const thisKey = `${round}:${i}`;
  if (cardKey !== thisKey) {
    setCardKey(thisKey);
    setLeft(speedSeconds);
  }
  useEffect(() => {
    if (!timed || mode !== "cards" || left <= 0) return;
    const id = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [timed, mode, left]);

  // The card keeps the keyboard focus, so Enter and space grade it instead of pressing the last button clicked.
  const deck = useRef<HTMLElement>(null);
  useEffect(() => {
    // ...unless a page or card number box has it: stepping with its arrows keeps you in the box.
    if (mode === "cards" && !document.activeElement?.closest(".nb-numnav"))
      deck.current?.focus({ preventScroll: true });
  }, [mode, i]);
  // Card by card is a focus screen, like the old site: the site header steps aside and only the card stays.
  const focus = mode === "cards" && !result;
  useEffect(() => {
    if (!focus) return;
    const root = document.documentElement;
    root.dataset.focus = "cards";
    window.scrollTo(0, 0);
    return () => {
      delete root.dataset.focus;
    };
  }, [focus]);

  const grade = (result: "correct" | "wrong") => {
    if (!card || !rules) return;
    play(i + 1 < cards.length ? (result === "correct" ? "correct" : "again") : "finish");
    // Going back to a card and grading it again replaces its earlier grade.
    const nextReads = [
      ...reads.filter((r) => r.itemId !== card.it.id),
      {
        itemId: card.it.id,
        cardTypeKey: card.it.cardType,
        segments: card.it.segments,
        card: card.it.card?.id,
        script: card.it.script,
        result,
        gradedBy: grader,
        timedOut: timed && left <= 0,
        noPenalty,
      },
    ];
    setReads(nextReads);
    if (result === "correct") {
      setBurst((n) => n + 1);
      // The same cheer that pops over the card is said aloud (inside the tap, as phones require).
      if (cheers.length) say(cheerOf(cheers, nextReads.length));
    }
    if (i + 1 < cards.length) {
      setI(i + 1);
      if (breakAt.includes(i + 1) && breakGames.length) {
        setBreakGame(breakGames[breakAt.indexOf(i + 1) % breakGames.length].key);
        setMode("break");
      }
      return;
    }
    // Finished: fold the session into the active device profile (one is created on first use).
    const me = ensureProfile(device, catalog, t("profile.defaultName"));
    const done = finishLesson(me, rules, lesson.bookPage, nextReads);
    const before = new Set(me.badges);
    const badges = earnedBadges(done.profile, catalog.badges);
    const profile = {
      ...done.profile,
      badges: [...new Set([...me.badges, ...badges])],
    };
    updateProfile(me.id, () => profile);
    setResult({
      summary: done.summary,
      missed: done.missed,
      newBadges: badges.filter((b) => !before.has(b)),
      profile,
      total: nextReads.length,
    });
  };

  const restart = () => {
    setReads([]);
    setI(0);
    setResult(null);
    setMode("page");
    setRound(round + 1);
  };

  // Keys: on the page the arrows turn pages in reading direction; on the cards they move between cards,
  // Enter, space or 1 grade right, Backspace or 2 grade again, Escape goes back to the page.
  const open = (n: number | null) => n !== null && n !== lesson.bookPage && router.push(t.href(`/lesson/${n}`));
  const toCard = (n: number) => setI(Math.min(Math.max(n, 0), cards.length - 1));
  // A typed page that is not in the book goes to the nearest one that is; the cards stay open there.
  const openCardsAt = (n: number) => {
    const pages = lessons.map((l) => l.bookPage);
    if (!pages.length) return;
    const near = pages.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
    if (near !== lesson.bookPage) router.push(t.href(`/lesson/${near}?view=cards`));
  };
  const lastPage = lessons.at(-1)?.bookPage ?? lesson.bookPage;
  useShortcuts(
    result
      ? {}
      : mode === "page"
        ? {
            "book.next": () => open(next),
            "book.prev": () => open(prev),
            "book.first": () => open(first),
            "book.last": () => open(last),
          }
        : mode === "cards"
          ? {
              "cards.right": () => grade("correct"),
              "cards.again": () => grade("wrong"),
              "cards.back": () => setMode("page"),
              "book.next": () => toCard(i + 1),
              "book.prev": () => toCard(i - 1),
              "book.first": () => toCard(0),
              "book.last": () => toCard(cards.length - 1),
            }
          : {},
  );

  if (result)
    return (
      <>
        {celebrate && <Celebrate burst={-1} big />}
        <Result lesson={lesson} data={result} next={next} onAgain={restart} />
      </>
    );

  return (
    <main className={`nb-page nb-lesson${mode === "cards" ? " nb-focus" : ""}`}>
      <div className="nb-spread" hidden={mode === "cards"}>
        <div className="nb-row" dir="rtl" lang="ar">
          {lesson.unitTag && <Ribbon colour="color.purple.deep">{lesson.unitTag}</Ribbon>}
          {lesson.observeTag && <Ribbon colour="color.teal.deep">{lesson.observeTag}</Ribbon>}
          {lesson.lessonTag && <Ribbon colour="color.tag.lesson">{lesson.lessonTag}</Ribbon>}
        </div>
        {cards.length > 0 && mode !== "break" && (
          <Seg
            label={t("lesson.view")}
            value={mode}
            onChange={(m) => setMode(m)}
            options={[
              { value: "page", label: t("lesson.page") },
              { value: "cards", label: t("lesson.cards") },
            ]}
          />
        )}
      </div>

      {mode === "break" ? (
        <section className="nb-card nb-anim-rise nb-break-embed" aria-label={t("lesson.breakTitle")}>
          <div className="nb-spread">
            <div>
              <h2 className="nb-h2">{t("lesson.breakTitle")}</h2>
              <p className="nb-muted nb-m0">{t("lesson.breakText")}</p>
            </div>
            <button type="button" className="nb-btn nb-btn-ok" onClick={() => setMode("cards")}>
              {t("lesson.continue")} <Icon name="next" size={22} className="nb-dir-flip" />
            </button>
          </div>
          <Seg
            label={t("games.breaks")}
            value={breakGame ?? breakGames[0]?.key ?? ""}
            onChange={setBreakGame}
            options={breakGames.map((g) => ({ value: g.key, label: g.name }))}
          />
          {BreakGame && <BreakGame key={breakGame} from={String(lesson.bookPage)} embedded />}
        </section>
      ) : mode === "page" ? (
        <section className="nb-card nb-anim-rise" aria-label={t("lesson.pageTag", { page: lesson.bookPage })}>
          <Dua />
          <div className="nb-spread">
            <PageNumber page={lesson.bookPage} />
            <ShareButton page={lesson.bookPage} />
          </div>
          {/* The printed page reads right to left whatever the app's language. */}
          <div className="nb-book" dir="rtl" lang="ar">
            {lesson.nurPage ? (
              // The page as the book prints it, drawn by the dataset viewer's own code (its title is an h2).
              <>
                <h1 className="sr-only">{lesson.title}</h1>
                <NurPageView page={lesson.nurPage}>{printed}</NurPageView>
              </>
            ) : (
              <>
                <h1 className="nb-h1">{lesson.title}</h1>
                {printed}
              </>
            )}
          </div>
          <div className="nb-row nb-row-btns">
            {cards.length > 0 && (
              <button type="button" className="nb-btn nb-btn-ok nb-anim-shine nb-cta" onClick={() => setMode("cards")}>
                {t("lesson.startCards")} <Icon name="next" size={22} className="nb-dir-flip" />
              </button>
            )}
            {cards.length > 0 && (
              <Link href={t.href(`/games?page=${lesson.bookPage}`)} className="nb-btn nb-btn-soft">
                <Icon name="cards" size={26} />
                {t("lesson.wordGames")}
              </Link>
            )}
          </div>
          <nav className="nb-spread nb-pager" aria-label={t("lesson.pageTag", { page: lesson.bookPage })}>
            {prev !== null ? (
              <Link
                href={t.href(`/lesson/${prev}`)}
                className="nb-btn nb-btn-quiet"
                aria-keyshortcuts={ariaKeys("book.prev", dir)}
              >
                <Icon name="next" size={20} tone="lavender" className="nb-flip nb-dir-flip" /> {t("lesson.prev")}
              </Link>
            ) : (
              <span />
            )}
            {next !== null && (
              <Link
                href={t.href(`/lesson/${next}`)}
                className="nb-btn nb-btn-quiet"
                aria-keyshortcuts={ariaKeys("book.next", dir)}
              >
                {t("lesson.next")} <Icon name="next" size={20} tone="lavender" className="nb-dir-flip" />
              </Link>
            )}
          </nav>
        </section>
      ) : (
        card && (
          <section
            ref={deck}
            tabIndex={-1}
            className="nb-cards nb-cards-focus nb-anim-rise"
            aria-label={t("lesson.cards")}
          >
            <div className="nb-focus-bar">
              <button
                type="button"
                className="nb-btn nb-btn-quiet nb-btn-share"
                aria-keyshortcuts={ariaKeys("cards.back", dir)}
                onClick={() => setMode("page")}
              >
                <Icon name="next" size={20} tone="lavender" className="nb-flip nb-dir-flip" /> {t("lesson.page")}
              </button>
              <div className="nb-focus-navs">
                <NumberNav
                  id="nb-go-page"
                  label={t("lesson.navPage")}
                  value={lesson.bookPage}
                  total={t("lesson.navOf", { total: lastPage })}
                  onGo={openCardsAt}
                  onPrev={prev !== null ? () => router.push(t.href(`/lesson/${prev}?view=cards`)) : null}
                  onNext={next !== null ? () => router.push(t.href(`/lesson/${next}?view=cards`)) : null}
                  prevLabel={t("lesson.prev")}
                  nextLabel={t("lesson.next")}
                />
                <NumberNav
                  id="nb-go-card"
                  label={t("lesson.navCard")}
                  value={i + 1}
                  total={t("lesson.navOf", { total: cards.length })}
                  onGo={(n) => toCard(n - 1)}
                  onPrev={i > 0 ? () => toCard(i - 1) : null}
                  onNext={i + 1 < cards.length ? () => toCard(i + 1) : null}
                  prevLabel={t("lesson.prevCard")}
                  nextLabel={t("lesson.nextCard")}
                  prevKeys={ariaKeys("book.prev", dir)}
                  nextKeys={ariaKeys("book.next", dir)}
                />
              </div>
            </div>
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
              {/* After a right read the cheer pops out big over the new card, then floats away. */}
              {streak > 0 && cheers.length > 0 && (
                <span className="nb-cheer-wrap" role="status">
                  <span key={reads.length} className="nb-cheer nb-anim-cheer">
                    <Icon name="star" size={40} /> {cheerOf(cheers, reads.length)}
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
          </section>
        )
      )}
    </main>
  );
}
