"use client";

import { useToolUse } from "@/components/app/usage";
import Link from "@/components/app/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { useGradeKeys, ReadGrade } from "@/components/app/keys";
import { ensureProfile } from "@/components/app/profiles";
import { Icon } from "@/components/book/icon";
import { Num, Tag } from "@/components/book/parts";
import { BigWord, pillVars, spoken } from "@/components/book/word";
import type { Word } from "@/modules/content/service";
import { addEffort, addToAlbum } from "@/modules/progress/local";
import { placementStart, type PlacementRead } from "@/modules/progress/placement";
import { updateProfile, useDevice } from "@/modules/progress/store";

import { LeaveDialog, RoundEnd, StageBar, useLeaveGuard, useStageFocus } from "./stage";

type Stage = "intro" | "loading" | "test" | "result" | "failed";

/**
 * The placement test: 30 words from across the book, easiest first. Whoever sits with the learner grades each
 * one; at the end it suggests the page to start from. It is only a suggestion: no page is marked read, and no
 * stars or points change (the words read count as effort, and those read right go into the album).
 */
export function Placement() {
  useToolUse("placement");
  const { lessons, catalog } = useApp();
  const t = useT();
  const device = useDevice();
  const [stage, setStage] = useState<Stage>("intro");
  const [words, setWords] = useState<Word[]>([]);
  const [reads, setReads] = useState<PlacementRead[]>([]);
  const [start, setStart] = useState<number | null>(null);
  const pages = lessons.filter((l) => l.drillable > 0).map((l) => l.bookPage);

  const begin = async () => {
    setStage("loading");
    setReads([]);
    const r = await fetch("/api/v1/placement", { cache: "no-store" }).catch(() => null);
    const d = r?.ok ? ((await r.json()) as { words: Word[] }) : null;
    if (!d?.words.length) return setStage("failed");
    setWords(d.words);
    setStage("test");
  };

  const grade = (right: boolean) => {
    const w = words[reads.length];
    if (!w) return;
    const next = [...reads, { page: w.bookPage, right }];
    setReads(next);
    if (next.length < words.length) return;
    const page = placementStart(next, pages);
    setStart(page);
    setStage("result");
    // A learner with no profile on this device yet gets one, so the suggestion is kept (as cards and games do).
    const me = ensureProfile(device, catalog, t("profile.defaultName"));
    const gotRight = words.filter((_, i) => next[i].right).map((x) => ({ itemId: x.id, bookPage: x.bookPage }));
    updateProfile(me.id, (p) => ({
      ...addToAlbum(addEffort(p, { words: next.length }), gotRight),
      placement: { at: new Date().toISOString(), start: page, right: gotRight.length, total: next.length },
    }));
  };

  const w = words[reads.length];
  const testing = stage === "test" && Boolean(w);
  useGradeKeys(testing ? () => grade(true) : undefined, testing ? () => grade(false) : undefined);
  const right = reads.filter((r) => r.right).length;
  const startLesson = lessons.find((l) => l.bookPage === start);

  // A reader is taken to the test when it starts (the start button is gone), hears each card, and is taken to
  // the suggestion at the end.
  const test = useRef<HTMLElement>(null);
  const done = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (stage === "test") test.current?.focus({ preventScroll: true });
    if (stage === "result") done.current?.focus();
  }, [stage]);
  const sayCard = useEffectEvent(() => {
    if (!w) return;
    announce(spoken(w.segments));
  });
  const wid = w?.id;
  useEffect(() => {
    if (stage === "test") sayCard();
  }, [stage, wid]);

  // Leaving with cards read asks first, as the lesson's challenge does (the test keeps nothing until its end).
  const busy = testing && reads.length > 0;
  const { leaving, guard, guardLink, stay, leave } = useLeaveGuard(busy);
  useStageFocus();
  const toIntro = () => {
    setStage("intro");
    setReads([]);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(".nb-placement-intro .nb-btn-ok")?.focus());
  };

  return (
    <main className={`nb-page nb-lesson nb-focus nb-cards-lesson${testing ? " nb-cards-play" : ""}`}>
      {/* The lesson's bar: back (to the pages, or out of the test to its first screen) and, in the test, its
          progress line. No page box or stars: the test is not a page and changes no score. */}
      <StageBar
        guardLink={guardLink}
        back={
          testing
            ? { label: t("placement.exit"), onClick: () => guard(toIntro) }
            : { label: t("placement.toPages"), href: t.href("/cards") }
        }
        progress={
          testing
            ? {
                value: reads.length / words.length,
                label: t("lesson.cardOf", { n: reads.length, total: words.length }),
              }
            : undefined
        }
      />

      {(stage === "intro" || stage === "loading" || stage === "failed") && (
        <section className="nb-card nb-anim-rise nb-placement-intro">
          <Icon name="flag" size={64} />
          <h1 className="nb-h1">{t("placement.title")}</h1>
          <p className="nb-sub">{t("placement.intro", { n: 30 })}</p>
          <ul className="nb-placement-steps">
            <li>{t("placement.step1")}</li>
            <li>{t("placement.step2")}</li>
            <li>{t("placement.step3")}</li>
          </ul>
          {stage === "failed" && (
            <p className="nb-error nb-m0" role="alert">
              {t("placement.failed")}
            </p>
          )}
          <button type="button" className="nb-btn nb-btn-ok nb-btn-big" disabled={stage === "loading"} onClick={begin}>
            {t(stage === "loading" ? "placement.loading" : "placement.start")}
          </button>
        </section>
      )}

      {testing && w && (
        <section
          ref={test}
          tabIndex={-1}
          className="nb-cards nb-cards-focus nb-cards-deck nb-anim-rise"
          aria-label={t("placement.title")}
        >
          <h1 className="nb-sr-only">{t("placement.title")}</h1>
          {/* The lesson's card: where the learner is and what this is in its corners, the arrow back over its side.
              There is no arrow forward: every card of the test is read and graded. */}
          <div className="nb-bigcard-row">
            <button
              type="button"
              className="nb-bigcard-arrow nb-bigcard-prev nb-tr-press"
              aria-label={t("lesson.prevCard")}
              title={t("lesson.prevCard")}
              disabled={reads.length === 0}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setReads(reads.slice(0, -1))}
            >
              <Icon name="back" size={30} tone="lavender" />
            </button>
            <div
              key={w.id}
              className="nb-bigcard nb-anim-turn"
              style={{
                ...pillVars("lavender"),
                fontFamily: w.script === "uthmani" ? "var(--nb-font-quran)" : undefined,
              }}
            >
              <span className="nb-bigcard-corner nb-bigcard-count">
                {t("placement.progress", { n: t.num(reads.length + 1), total: t.num(words.length) })}
              </span>
              <span className="nb-bigcard-corner nb-bigcard-kind">
                <Tag palette="lavender">
                  <Icon name="flag" size={18} tone="lavender" /> {t("placement.title")}
                </Tag>
              </span>
              <BigWord segments={w.segments} card={w.card} />
            </div>
          </div>
          <ReadGrade keys="grade" onGrade={(g) => grade(g === "correct")} />
        </section>
      )}

      {stage === "result" && start !== null && <h1 className="nb-sr-only">{t("placement.title")}</h1>}
      {stage === "result" && start !== null && (
        <RoundEnd
          icon="trophy"
          tone="lime"
          title={t("placement.suggest", { page: start })}
          headingRef={done}
          stats={[
            { icon: "check", tone: "lime", value: <Num n={right} />, label: t("result.correct") },
            { icon: "review", tone: "salmon", value: <Num n={reads.length - right} />, label: t("result.review") },
          ]}
          actions={
            <>
              <Link href={t.href(`/cards/${start}`)} className="nb-btn nb-btn-ok nb-w-auto">
                {t("placement.open", { page: start })} <Icon name="forward" size={22} />
              </Link>
              <button type="button" className="nb-btn nb-btn-soft nb-w-auto" onClick={begin}>
                {t("placement.retake")}
              </button>
              <Link href={t.href("/cards")} className="nb-btn nb-btn-quiet nb-w-auto">
                {t("placement.toPages")}
              </Link>
            </>
          }
        >
          {startLesson && (
            <p className="nb-sub nb-book-text nb-center" lang="ar">
              {startLesson.stageTitle} · {startLesson.title}
            </p>
          )}
          <ol className="nb-placement-dots nb-plain" aria-label={t("placement.cards")}>
            {reads.map((r, i) => (
              <li
                key={i}
                role="img"
                data-right={r.right ? "" : undefined}
                aria-label={t(r.right ? "placement.dotRight" : "placement.dotWrong", { page: r.page })}
                title={t(r.right ? "placement.dotRight" : "placement.dotWrong", { page: r.page })}
              />
            ))}
          </ol>
          <p className="nb-muted nb-m0 nb-center">{t("placement.only")}</p>
        </RoundEnd>
      )}

      {leaving && (
        <LeaveDialog
          title={t("placement.leave.title")}
          text={t("placement.leave.text", { n: reads.length, total: words.length })}
          leaveLabel={t("placement.leave.go")}
          stayLabel={t("placement.leave.stay")}
          onLeave={leave}
          onStay={stay}
        />
      )}
    </main>
  );
}
