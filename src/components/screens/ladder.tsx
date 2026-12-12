"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { useDir, useGradeKeys, GradePair } from "@/components/app/keys";
import { ariaKeys } from "@/modules/keyboard/keys";
import { Avatar } from "@/components/app/header";
import { ensureProfile } from "@/components/app/profiles";
import { useScoring } from "@/components/app/sound";
import { Seg } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { Meter, Num } from "@/components/book/parts";
import { Pill, pillVars, spoken } from "@/components/book/word";
import { active, earnedBadges, gameRead } from "@/modules/progress/local";
import { updateProfile, useDevice } from "@/modules/progress/store";
import { pointsFor } from "@/modules/scoring/engine";

import { HomeworkDoneNote, useHomework, useHomeworkDone } from "./homework-context";
import { GameShell, NoWords, shuffled, useGameWords, type Word } from "./word-game";

export function Ladder({ from }: { from: string }) {
  const { catalog } = useApp();
  const t = useT();
  const device = useDevice();
  const game = catalog.games.find((g) => g.key === "ladder");
  const cfg = (game?.defaultConfig ?? {}) as { rungOptions?: number[]; defaultRungs?: number };
  const [rungs, setRungs] = useState(cfg.defaultRungs ?? 5);
  const [round, setRound] = useState(1);
  const { words: pool, ready } = useGameWords(from);
  // A homework climbs every word of its page.
  const homework = useHomework();
  const height = homework ? pool.length : rungs;
  const words = useMemo(() => shuffled(pool, round).slice(0, height), [pool, round, height]);
  // A new set of words starts a new climb (state reset during render, not in an effect).
  const key = `${height}:${words.map((w) => w.id).join(",")}`;
  const fresh = () => ({ key, queue: words, climbed: [] as Word[], points: 0, tries: 0 });
  const [run, setRun] = useState(fresh);
  if (run.key !== key) setRun(fresh());
  const { queue, climbed, points, tries } = run.key === key ? run : fresh();
  const rules = useScoring();
  const atPeak = words.length > 0 && climbed.length === words.length;
  useHomeworkDone(atPeak);
  const me = active(device);
  const ladder = useRef<HTMLOListElement>(null);
  const climber = useRef<HTMLSpanElement>(null);
  // The badge goes to the rung the child stands on, or above the top rung once they reach the peak. Written
  // straight to its style (no re-render), so its transition carries it up from where it was.
  useLayoutEffect(() => {
    const list = ladder.current;
    const badge = climber.current;
    if (!list || !badge) return;
    const rung = list.querySelector<HTMLElement>(".nb-rung.here") ?? list.querySelector<HTMLElement>(".nb-rung");
    if (!rung) return;
    const y =
      list.offsetTop +
      rung.offsetTop +
      (atPeak ? -rung.offsetHeight : 0) +
      rung.offsetHeight / 2 -
      badge.offsetHeight / 2;
    badge.style.transform = `translateY(${y}px)`;
  }, [climbed.length, atPeak, key]);
  const pal = game?.fillTokenKey.split(".")[2] ?? "peach";

  const dir = useDir();
  const grade = (result: "correct" | "wrong") => {
    if (!rules || !queue.length) return;
    const reachedPeak = result === "correct" && climbed.length + 1 === words.length;
    const gained = pointsFor(rules, { surface: "ladder", cardTypeKey: queue[0].cardType, result, reachedPeak });
    const [head, ...rest] = queue;
    const nextQueue = result === "wrong" ? [...rest, head] : rest;
    // The rung the child is on and the next word to read, said after each grade (the buttons keep focus).
    const textOf = (w: Word) => spoken(w.segments);
    const at = climbed.length + (result === "correct" ? 1 : 0);
    announce(
      reachedPeak
        ? t("ladder.peak")
        : t(result === "correct" ? "ladder.sayUp" : "ladder.sayStay", {
            n: t.num(at + 1),
            word: nextQueue[0] ? textOf(nextQueue[0]) : "",
          }),
    );
    if (reachedPeak) requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-ladder-again]")?.focus());
    setRun({
      key,
      tries: tries + 1,
      points: points + gained,
      queue: nextQueue,
      climbed: result === "wrong" ? climbed : [...climbed, head],
    });
    // A slip banks the word like any other miss; the climb's points and peaks count toward the level.
    updateProfile(ensureProfile(device, catalog, t("profile.defaultName")).id, (p) => {
      const read = { itemId: head.id, bookPage: head.bookPage, segments: head.segments, result };
      const next = { ...gameRead(p, rules, read, gained), peaks: p.peaks + (reachedPeak ? 1 : 0) };
      return { ...next, badges: [...new Set([...p.badges, ...earnedBadges(next, catalog.badges)])] };
    });
  };
  const grading = !atPeak && queue.length > 0;
  useGradeKeys(grading ? () => grade("correct") : undefined, grading ? () => grade("wrong") : undefined);

  // On a tall ladder the rung the child now stands on is brought into sight after each grade.
  useEffect(() => {
    if (tries) document.querySelector(".nb-rung.here")?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [tries]);

  const steps = words.map((w, k) => ({
    w: k < climbed.length ? climbed[k] : k === climbed.length ? queue[0] : null,
    k,
  }));
  const peakBadge = catalog.badges.find((b) => (b.criteria as { type?: string }).type === "ladder_peaks");

  const tools = !homework && cfg.rungOptions && (
    <Seg
      label={t("ladder.rung")}
      value={String(rungs)}
      onChange={(v) => setRungs(Number(v))}
      options={cfg.rungOptions.map((n) => ({ value: String(n), label: t("ladder.rungs", { n }) }))}
    />
  );
  if (!ready || !pool.length)
    return (
      <GameShell gameKey="ladder" from={from}>
        <NoWords from={from} loading={!ready} />
      </GameShell>
    );

  return (
    <GameShell gameKey="ladder" from={from} tools={tools} onNewRound={() => setRound(round + 1)}>
      <div className="nb-cols">
        <section className="nb-card nb-col-main nb-anim-rise nb-ladder-card">
          <div className={`nb-ladder-top${atPeak ? " nb-anim-pop" : ""}`} aria-hidden="true">
            <Icon name="crown" size={48} />
            <b>{atPeak ? t("ladder.peak") : t("ladder.top")}</b>
          </div>
          {/* A list of rungs, top first: each says its number, its word and whether it is climbed, the one the
              child stands on marked as the current step. */}
          <div className="nb-ladder-wrap">
            <ol ref={ladder} className="nb-ladder" style={pillVars(pal)} aria-label={t("ladder.rungsLabel")}>
              {[...steps].reverse().map(({ w, k }) => {
                const state = k < climbed.length ? "done" : k === climbed.length ? "here" : "next";
                const word = w ? spoken(w.segments) : "";
                return (
                  <li key={k} className={`nb-rung ${state}`} aria-current={state === "here" ? "step" : undefined}>
                    <span className="nb-sr-only">{t(`ladder.rungSay.${state}`, { n: t.num(k + 1), word })}</span>
                    <span className="nb-rung-no" aria-hidden="true">
                      {state === "done" ? <Icon name="check" size={22} tone="lime" /> : <b>{t.num(k + 1)}</b>}
                    </span>
                    {w ? (
                      <Pill
                        aria-hidden="true"
                        segments={w.segments}
                        script={w.script}
                        card={w.card}
                        kind={w.kind}
                        palette={state === "done" ? "lime" : state === "here" ? "yellow" : "gray"}
                        size={state === "here" ? 30 : 26}
                      />
                    ) : (
                      <span className="nb-pill nb-rung-blank" style={pillVars("gray")} aria-hidden="true" />
                    )}
                  </li>
                );
              })}
            </ol>
            {/* The child climbing: their badge moves up to the rung they stand on (motion "climb"). Only seen; each
              rung says where the child is. */}
            <span ref={climber} className="nb-ladder-climber nb-tr-climb" aria-hidden="true">
              <Avatar profile={me} />
            </span>
          </div>
          <p className="nb-muted nb-center nb-m0">{t("ladder.howTo")}</p>
          {atPeak ? (
            <div className="nb-row nb-row-btns nb-center">
              <HomeworkDoneNote finished />
              <button
                type="button"
                data-ladder-again=""
                className="nb-btn nb-btn-ok nb-btn-big"
                onClick={() => {
                  setRound(round + 1);
                  requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-ladder-grade]")?.focus());
                }}
              >
                {t("ladder.again")}
              </button>
            </div>
          ) : (
            <div className="nb-row nb-row-btns nb-center nb-ladder-grade">
              <GradePair
                right={
                  <button
                    type="button"
                    data-ladder-grade=""
                    className="nb-btn nb-btn-ok nb-btn-big"
                    aria-keyshortcuts={ariaKeys("grade.right", dir)}
                    disabled={!queue.length}
                    onClick={() => grade("correct")}
                  >
                    <Icon name="check" size={24} colours={{ fill: "color.surface", line: "color.surface" }} />{" "}
                    {t("lesson.right")}
                  </button>
                }
                wrong={
                  <button
                    type="button"
                    className="nb-btn nb-btn-again nb-btn-big"
                    aria-keyshortcuts={ariaKeys("grade.wrong", dir)}
                    disabled={!queue.length}
                    onClick={() => grade("wrong")}
                  >
                    {t("lesson.again")}
                  </button>
                }
              />
            </div>
          )}
        </section>
        <aside className="nb-col-side">
          <section className="nb-card">
            <h2 className="nb-h2">{t("ladder.round")}</h2>
            <div className="nb-spread">
              <span className="nb-muted">{t("ladder.rung")}</span>
              <b>{t("ladder.of", { n: climbed.length, total: words.length })}</b>
            </div>
            <Meter
              value={words.length ? climbed.length / words.length : 0}
              palette={pal}
              label={t("ladder.of", { n: climbed.length, total: words.length })}
            />
            <div className="nb-spread">
              <span className="nb-muted">{t("ladder.points")}</span>
              <b>
                <Num n={points} />
              </b>
            </div>
            <div className="nb-spread">
              <span className="nb-muted">{t("ladder.tries")}</span>
              <b>
                <Num n={tries} />
              </b>
            </div>
          </section>
          {peakBadge && (
            <section className="nb-band nb-band-row" style={pillVars(peakBadge.fillTokenKey.split(".")[2])}>
              <Icon name={peakBadge.iconKey} size={40} tone={peakBadge.fillTokenKey.split(".")[2]} />
              <div>
                <b>{t("ladder.badgeGoal", { name: peakBadge.name })}</b>
                <div className="nb-muted">{t("ladder.badgeHow")}</div>
              </div>
            </section>
          )}
        </aside>
      </div>
    </GameShell>
  );
}
