"use client";

import { useToolUse } from "@/components/app/usage";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { useDir, useGradeKeys, GradePair } from "@/components/app/keys";
import { ariaKeys } from "@/modules/keyboard/keys";
import { ensureProfile } from "@/components/app/profiles";
import { Icon } from "@/components/book/icon";
import { Meter, Tag } from "@/components/book/parts";
import { BigWord, pillVars, spoken } from "@/components/book/word";
import type { Word } from "@/modules/content/service";
import { addEffort, addToAlbum } from "@/modules/progress/local";
import { placementStart, type PlacementRead } from "@/modules/progress/placement";
import { updateProfile, useDevice } from "@/modules/progress/store";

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
  const dir = useDir();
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

  return (
    <main className="nb-page nb-narrow">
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

      {stage === "test" && w && (
        <section
          ref={test}
          tabIndex={-1}
          className="nb-cards nb-cards-focus nb-placement-test nb-anim-rise"
          aria-label={t("placement.title")}
        >
          <h1 className="nb-sr-only">{t("placement.title")}</h1>
          <div className="nb-bigcard-head">
            <span className="nb-bigcard-count">
              {t("placement.progress", { n: t.num(reads.length + 1), total: t.num(words.length) })}
            </span>
            <span />
            <span className="nb-bigcard-kind">
              <Tag palette="lavender">{t("placement.title")}</Tag>
            </span>
          </div>
          <Meter
            value={reads.length / words.length}
            palette="lavender"
            label={t("lesson.cardOf", { n: reads.length, total: words.length })}
          />
          <div
            key={w.id}
            className="nb-bigcard nb-anim-turn"
            style={{ ...pillVars("lavender"), fontFamily: w.script === "uthmani" ? "var(--nb-font-quran)" : undefined }}
          >
            <BigWord segments={w.segments} card={w.card} />
          </div>
          <p className="nb-muted nb-center">{t("lesson.readAloud")}</p>
          <div className="nb-focus-btns">
            <GradePair
              right={
                <button
                  type="button"
                  className="nb-btn nb-btn-ok nb-btn-big"
                  aria-keyshortcuts={ariaKeys("grade.right", dir)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => grade(true)}
                >
                  <Icon name="check" size={26} colours={{ fill: "color.surface", line: "color.surface" }} />{" "}
                  {t("lesson.right")}
                </button>
              }
              wrong={
                <button
                  type="button"
                  className="nb-btn nb-btn-again nb-btn-big"
                  aria-keyshortcuts={ariaKeys("grade.wrong", dir)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => grade(false)}
                >
                  {t("lesson.again")}
                </button>
              }
            />
          </div>
          <div className="nb-row nb-center nb-wrap">
            {reads.length > 0 && (
              <button type="button" className="nb-btn nb-btn-quiet" onClick={() => setReads(reads.slice(0, -1))}>
                <Icon name="back" size={20} tone="lavender" /> {t("lesson.prevCard")}
              </button>
            )}
            {/* A way out of the test without the browser's back button: back to its first screen. */}
            <button
              type="button"
              className="nb-btn nb-btn-quiet"
              onClick={() => {
                setStage("intro");
                setReads([]);
                requestAnimationFrame(() =>
                  document.querySelector<HTMLElement>(".nb-placement-intro .nb-btn-ok")?.focus(),
                );
              }}
            >
              <Icon name="stop" size={20} /> {t("placement.exit")}
            </button>
          </div>
        </section>
      )}

      {stage === "result" && start !== null && (
        <section className="nb-card nb-anim-rise nb-placement-result" style={pillVars("lime")}>
          <Icon name="trophy" size={64} />
          <h1 ref={done} tabIndex={-1} className="nb-h1">
            {t("placement.suggest", { page: start })}
          </h1>
          {startLesson && (
            <p className="nb-sub nb-book-text" lang="ar">
              {startLesson.stageTitle} · {startLesson.title}
            </p>
          )}
          <p className="nb-m0">{t("placement.score", { n: t.num(right), total: t.num(reads.length) })}</p>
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
          <p className="nb-muted nb-m0">{t("placement.only")}</p>
          <div className="nb-row nb-row-btns nb-center">
            <Link href={t.href(`/cards/${start}`)} className="nb-btn nb-btn-ok nb-w-auto">
              {t("placement.open", { page: start })} <Icon name="forward" size={22} />
            </Link>
            <button type="button" className="nb-btn nb-btn-soft nb-w-auto" onClick={begin}>
              {t("placement.retake")}
            </button>
            <Link href={t.href("/cards")} className="nb-btn nb-btn-quiet nb-w-auto">
              {t("placement.toPages")}
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
