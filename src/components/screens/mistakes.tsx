"use client";

import { useToolUse } from "@/components/app/usage";
import type { ReactNode } from "react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { Companion } from "@/components/app/farida";
import { useDir, useShortcuts, GradePair } from "@/components/app/keys";
import { useScoring, useSetting } from "@/components/app/sound";
import { Icon } from "@/components/book/icon";
import { Dots, Meter, Num } from "@/components/book/parts";
import { BigWord, Pill, pillVars, spoken } from "@/components/book/word";
import {
  active,
  earnedBadges,
  type Mistake,
  masteredCount,
  openMistakes,
  removeMistake,
  restoreMistake,
  reviewMistake,
  scriptOfMistake,
} from "@/modules/progress/local";
import { ariaKeys } from "@/modules/keyboard/keys";
import { updateProfile, useDevice } from "@/modules/progress/store";

type Mode = "loop" | "single_pass" | "instant_repeat";

/** A verse or a sentence (words with spaces, not a word cut into cells) takes a whole row of the bank's grid. */
const isLong = (m: Mistake) =>
  /\s/.test(
    m.segments
      .map((s) => s.text)
      .join("")
      .trim(),
  ) && !m.segments.some((s) => s.cellBreakAfter);
const MODES: { value: Mode; key: string; icon: string }[] = [
  { value: "loop", key: "loop", icon: "review" },
  { value: "single_pass", key: "single", icon: "next" },
  { value: "instant_repeat", key: "instant", icon: "timer" },
];

/** The mistake bank: inside "My words", under its `top` (the page's title and its two parts). */
export function Mistakes({ top }: { top?: ReactNode } = {}) {
  useToolUse("mistakes");
  const { catalog, lessons } = useApp();
  const t = useT();
  const me = active(useDevice());
  const rules = useScoring();
  const need = rules?.mastery.consecutiveCorrect ?? 3;
  // The learner's own choice in their settings, else their class's, else the platform's.
  const chosen = useSetting<Mode>("lesson.remediationDrillMode", "loop");
  const [mode, setMode] = useState<Mode>(chosen);
  const [queue, setQueue] = useState<Mistake[] | null>(null);
  /** The words a review began with, so its progress and its summary count against them. */
  const [started, setStarted] = useState<string[]>([]);
  const [miss, setMiss] = useState<string | null>(null);
  const open = me ? openMistakes(me) : [];
  const byPage = [...new Set(open.map((m) => m.bookPage))].sort((a, b) => a - b);
  const badge = catalog.badges.find((b) => (b.criteria as { type?: string }).type === "words_mastered");
  const target = (badge?.criteria as { count?: number } | undefined)?.count ?? 0;
  const mastered = me ? masteredCount(me) : 0;
  const dir = useDir();
  // The last word taken out by hand, so it can be put back.
  const [removed, setRemoved] = useState<Mistake | null>(null);
  const remove = (m: Mistake) => {
    if (!me) return;
    updateProfile(me.id, (p) => removeMistake(p, m.itemId));
    setRemoved(m);
  };
  const undo = () => {
    if (!me || !removed) return;
    updateProfile(me.id, (p) => restoreMistake(p, removed));
    setRemoved(null);
  };

  // A badge won while reviewing (the 20 words mastered, say), named under the card until the next one.
  const [won, setWon] = useState<string | null>(null);
  /** Each judgement of this review, newest last, so "previous card" takes the last one back. */
  const [history, setHistory] = useState<{ queue: Mistake[]; miss: string | null; before: Mistake }[]>([]);
  const begin = (words: Mistake[]) => {
    setStarted(words.map((m) => m.itemId));
    setWon(null);
    setHistory([]);
    setQueue(words);
  };
  // Back to the word before, with its judgement taken back: the word keeps the mastery it had before it. Its reading
  // still counts in the effort log, as it was read.
  const back = () => {
    const last = history.at(-1);
    if (!me || !last) return;
    updateProfile(me.id, (p) => ({
      ...p,
      mistakes: { ...p.mistakes, [last.before.itemId]: { ...last.before, updatedAt: new Date().toISOString() } },
    }));
    setHistory(history.slice(0, -1));
    setQueue(last.queue);
    setMiss(last.miss);
    setWon(null);
    // The button goes once nothing is left to take back: the card keeps the focus, and the word is said again.
    run.current?.focus({ preventScroll: true });
  };
  const grade = (result: "correct" | "wrong") => {
    if (!queue?.length || !me || !rules) return;
    const [w, ...rest] = queue;
    const before = me.mistakes[w.itemId];
    if (before) setHistory((h) => [...h, { queue, miss, before }]);
    // Mastering words here earns badges straight away, as a lesson or a game does.
    const withBadges = (p: typeof me) => {
      const next = reviewMistake(p, rules, w.itemId, result);
      return { ...next, badges: [...new Set([...p.badges, ...earnedBadges(next, catalog.badges)])] };
    };
    const fresh = withBadges(me).badges.filter((b) => !me.badges.includes(b));
    const badge = catalog.badges.find((b) => fresh.includes(b.key));
    setWon(badge ? badge.name : null);
    updateProfile(me.id, withBadges);
    if (result === "wrong" && mode === "instant_repeat" && miss !== w.itemId) {
      setMiss(w.itemId);
      return; // the same word again, straight away
    }
    setMiss(null);
    setQueue(result === "wrong" && mode === "loop" ? [...rest, w] : rest);
  };
  useShortcuts(
    queue?.length
      ? {
          "cards.right": () => grade("correct"),
          "cards.again": () => grade("wrong"),
          "cards.back": () => setQueue(null),
        }
      : {},
    // Only while the review card has the focus (see the cards view).
    () => Boolean(document.activeElement?.closest(".nb-mistakes-run")),
  );
  // The review takes the focus when it starts, says each word, and hands the focus to its last button at the end.
  const run = useRef<HTMLElement>(null);
  const reviewing = queue !== null;
  const current = queue?.[0];
  const turn = current ? current.itemId + (miss ?? "") : null;
  const sayWord = useEffectEvent(() => {
    if (current) announce(spoken(current.segments));
    else run.current?.querySelector<HTMLElement>("button")?.focus();
  });
  useEffect(() => {
    if (reviewing) run.current?.focus({ preventScroll: true });
  }, [reviewing]);
  useEffect(() => {
    if (reviewing) sayWord();
  }, [reviewing, turn]);

  if (queue) {
    const w = queue[0];
    const total = started.length;
    const stillOpen = new Set(open.map((m) => m.itemId));
    const masteredNow = started.filter((id) => !stillOpen.has(id)).length;
    const leftInBank = started.length - masteredNow;
    // The current word's mastery as it stands now (the queue keeps the word as it was when the review began).
    const streak = w ? (open.find((m) => m.itemId === w.itemId)?.correctStreak ?? w.correctStreak) : 0;
    const finished = total - new Set(queue.map((m) => m.itemId)).size;
    return (
      <main className="nb-page nb-narrow">
        <section
          ref={run}
          tabIndex={-1}
          aria-label={t("mistakes.title")}
          className="nb-card nb-cards nb-anim-rise nb-mistakes-run"
        >
          {/* A way out at any time, back to the bank (the words keep what this review gave them). */}
          <div className="nb-mistakes-run-top">
            <button type="button" className="nb-btn nb-btn-soft nb-btn-share" onClick={() => setQueue(null)}>
              <Icon name="back" size={20} /> {t("mistakes.exit")}
            </button>
            {w && history.length > 0 && (
              <button
                type="button"
                className="nb-btn nb-btn-soft nb-btn-share"
                onMouseDown={(e) => e.preventDefault()}
                onClick={back}
              >
                {t("lesson.prevCard")}
              </button>
            )}
            {w && <Dots n={streak} total={need} label={t("mistakes.mastery", { n: streak, total: need })} />}
          </div>
          {w ? (
            <>
              <h1 className="nb-sr-only">{t("mistakes.title")}</h1>
              <Meter
                value={total ? finished / total : 0}
                palette="mint"
                label={t("mistakes.progress", { n: finished, total })}
              />
              <span className="nb-muted">{t("mistakes.progress", { n: finished, total })}</span>
              <div
                key={w.itemId + (miss ?? "")}
                className="nb-bigcard nb-anim-pop"
                style={{
                  ...pillVars("pink"),
                  fontFamily: scriptOfMistake(w) === "uthmani" ? "var(--nb-font-quran)" : undefined,
                }}
              >
                <BigWord segments={w.segments} card={w.card} />
              </div>
              <p className="nb-muted nb-center">{t("lesson.readAloud")}</p>
              <div className="nb-row nb-row-btns nb-center">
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
              {won && (
                <p className="nb-band nb-center nb-anim-pop" role="status" style={pillVars("yellow")}>
                  <Icon name="crown" size={28} /> <b>{t("result.newBadge", { name: won })}</b>
                </p>
              )}
            </>
          ) : (
            <>
              <Icon name="trophy" size={72} />
              <h1 className="nb-h1 nb-ok-title">{t("mistakes.done")}</h1>
              <ul className="nb-mistakes-sum" role="list">
                <li>
                  <Dots n={need} total={need} label={t("mistakes.mastered")} />
                  {t("mistakes.sumMastered", { n: masteredNow })}
                </li>
                <li>
                  <Dots n={0} total={need} label={t("mistakes.new")} />
                  {t("mistakes.sumLeft", { n: leftInBank })}
                </li>
              </ul>
              <button type="button" className="nb-btn nb-btn-soft" onClick={() => setQueue(null)}>
                {t("mistakes.title")}
              </button>
            </>
          )}
        </section>
      </main>
    );
  }

  const startCard = (
    <section className="nb-card">
      <h2 className="nb-h2">{t("mistakes.start")}</h2>
      <div className="nb-field">
        <span className="nb-label">{t("mistakes.mode")}</span>
        <div className="nb-choice" role="radiogroup" aria-label={t("mistakes.mode")}>
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={mode === m.value}
              className="nb-tr-state"
              onClick={() => setMode(m.value)}
            >
              <Icon name={m.icon} size={26} tone={mode === m.value ? undefined : "gray"} />
              <span>
                <b>{t(`mistakes.${m.key}`)}</b>
                <span className="nb-muted">{t(`mistakes.${m.key}Hint`)}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <button
        type="button"
        className="nb-btn nb-btn-ok nb-anim-shine"
        disabled={!open.length}
        onClick={() => begin(open)}
      >
        {t("mistakes.review", { n: open.length })} <Icon name="forward" size={22} />
      </button>
    </section>
  );

  return (
    <main className="nb-page">
      {top}
      <div className="nb-cols">
        <div className="nb-col-main">
          <section className="nb-card nb-anim-rise">
            <div className="nb-spread">
              <div>
                {top ? (
                  <h2 className="nb-h2">{t("mistakes.title")}</h2>
                ) : (
                  <h1 className="nb-h1">{t("mistakes.title")}</h1>
                )}
                <p className="nb-sub">{t("mistakes.intro", { n: need })}</p>
              </div>
              <span className="nb-hide-phone nb-flex">
                <Icon name="box" size={64} tone="salmon" />
              </span>
            </div>
            <div className="nb-row nb-legend">
              <span className="nb-row">
                <Dots n={0} total={need} label={t("mistakes.new")} />
                <span className="nb-muted">{t("mistakes.new")}</span>
              </span>
              <span className="nb-row">
                <Dots n={need - 1} total={need} label={t("mistakes.close")} />
                <span className="nb-muted">{t("mistakes.close")}</span>
              </span>
              <span className="nb-row">
                <Dots n={need} total={need} label={t("mistakes.mastered")} />
                <span className="nb-muted">{t("mistakes.mastered")}</span>
              </span>
            </div>
          </section>
          {/* The way to review (and its start button) follows the intro on every screen, before the word lists, so a
              screen reader reaches it without going through every word. */}
          {open.length > 0 && startCard}
          {removed && (
            <div className="nb-undo nb-anim-pop" role="status">
              <span>{t("mistakes.removed")}</span>
              <button type="button" className="nb-btn nb-btn-soft nb-btn-share" onClick={undo}>
                {t("mistakes.undo")}
              </button>
            </div>
          )}
          {open.length === 0 && (
            <section className="nb-card nb-friend-note">
              <Companion size={56} />
              <p className="nb-muted nb-m0">{t("mistakes.empty")}</p>
            </section>
          )}
          {byPage.map((page) => {
            const l = lessons.find((x) => x.bookPage === page);
            const words = open.filter((m) => m.bookPage === page);
            return (
              <section key={page} className="nb-card nb-anim-rise">
                <div className="nb-spread">
                  <h2 className="nb-h2" lang="ar">
                    {l && <span className="nb-book-text">{l.title}</span>}
                    {l && " · "}
                    {t("lesson.pageTag", { page })}
                  </h2>
                  <span className="nb-muted">{t("mistakes.words", { n: words.length })}</span>
                </div>
                <div className="nb-grid nb-grid-140">
                  {words.map((m) => (
                    <div key={m.itemId} className={`nb-mcell${isLong(m) ? " nb-mcell-wide" : ""}`}>
                      <Pill segments={m.segments} script={scriptOfMistake(m)} card={m.card} palette="pink" size={26} />
                      <span className="nb-mcell-foot">
                        <Dots
                          n={m.correctStreak}
                          total={need}
                          label={t("mistakes.mastery", {
                            n: m.correctStreak,
                            total: need,
                          })}
                        />
                        <button
                          type="button"
                          className="nb-chip-btn nb-tr-press"
                          aria-label={t("mistakes.removeAria", {
                            word: spoken(m.segments),
                          })}
                          onClick={() => remove(m)}
                        >
                          {t("mistakes.remove")}
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="nb-btn nb-btn-soft nb-w-auto nb-self-start"
                  onClick={() => begin(words)}
                >
                  <Icon name="forward" size={20} /> {t("mistakes.reviewPage", { page })}
                </button>
              </section>
            );
          })}
        </div>
        <aside className="nb-col-side">
          {badge && (
            <section className="nb-card">
              <div className="nb-spread">
                <span className="nb-muted">{t("mistakes.masteredWeek")}</span>
                <b>
                  <Num n={mastered} />
                </b>
              </div>
              <Meter value={target ? mastered / target : 0} palette="mint" label={t("mistakes.masteredWeek")} />
              {mastered < target && (
                <span className="nb-muted">
                  {t("mistakes.toBadge", {
                    n: target - mastered,
                    name: badge.name,
                  })}
                </span>
              )}
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}
