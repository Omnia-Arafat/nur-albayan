"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { useDir, useShortcuts } from "@/components/app/keys";
import { ariaKeys } from "@/modules/keyboard/keys";
import { Celebrate } from "@/components/book/celebrate";
import { Seg } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { PageNote } from "@/components/staff/note-box";
import { PenArea } from "@/components/book/pen";
import { Dua } from "@/components/book/dua";
import { NumberNav } from "@/components/book/number-nav";
import { PageNumber, ShareButton } from "@/components/book/page-number";
import { Ribbon, Tag } from "@/components/book/parts";
import { NurPageView } from "@/components/book/nur";
import { BigWord, pillVars } from "@/components/book/word";
import type { Lesson } from "@/modules/content/service";

import { useCardSession } from "./card-session";
import { NoteText, SectionView } from "./page-view";
import { Result } from "./result";

type Mode = "page" | "cards";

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
  const { catalog, lessons } = useApp();
  const t = useT();
  const router = useRouter();
  const dir = useDir();
  const [view, setMode] = useState<Mode>(startInCards ? "cards" : "page");
  const session = useCardSession(lesson, { running: view === "cards" });
  const {
    cards,
    card,
    i,
    toCard,
    reads,
    result,
    grade,
    timed,
    left,
    cheer,
    burst,
    celebrate,
    breakGames,
    breakGame,
    setBreakGame,
    BreakGame,
    onBreak,
    resume,
  } = session;
  // A page with no words to read (an introduction, a rule) has no cards to open on.
  if (view === "cards" && cards.length === 0) setMode("page");
  const mode: Mode | "break" = view === "cards" && onBreak ? "break" : view;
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

  const restart = () => {
    session.restart();
    setMode("page");
  };

  // Keys: on the page the arrows turn pages in reading direction; on the cards they move between cards,
  // Enter, space or 1 grade right, Backspace or 2 grade again, Escape goes back to the page.
  const open = (n: number | null) => n !== null && n !== lesson.bookPage && router.push(t.href(`/lesson/${n}`));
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
            <button type="button" className="nb-btn nb-btn-ok" onClick={resume}>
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
        <>
          <section className="nb-card nb-anim-rise" aria-label={t("lesson.pageTag", { page: lesson.bookPage })}>
            <Dua />
            <div className="nb-spread">
              <PageNumber page={lesson.bookPage} />
              <ShareButton page={lesson.bookPage} />
            </div>
            {/* The printed page reads right to left whatever the app's language. */}
            <PenArea key={lesson.bookPage} page={String(lesson.bookPage)}>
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
            </PenArea>
            <div className="nb-row nb-row-btns">
              {cards.length > 0 && (
                <button
                  type="button"
                  className="nb-btn nb-btn-ok nb-anim-shine nb-cta"
                  onClick={() => setMode("cards")}
                >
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
          <PageNote bookPage={lesson.bookPage} />
        </>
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
          </section>
        )
      )}
    </main>
  );
}
