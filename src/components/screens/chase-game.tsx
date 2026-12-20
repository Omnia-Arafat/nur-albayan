"use client";

import { useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { GradeButtons, useGradeKeys } from "@/components/app/keys";
import { ensureProfile } from "@/components/app/profiles";
import { useScoring } from "@/components/app/sound";
import { Seg } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { Pill, pillVars, spoken } from "@/components/book/word";
import { earnedBadges, gameRead } from "@/modules/progress/local";
import { updateProfile, useDevice } from "@/modules/progress/store";
import { pointsFor } from "@/modules/scoring/engine";

import { GameShell, NoWords, shuffled, useGameWords, type Word } from "./word-game";
import { RoundEnd } from "./stage";

/** Steps of road behind the robber's start that it must cross to get away. */
const ESCAPE_ROOM = 6;

/**
 * The chase: a road with the cop at its start and the robber some steps ahead. Each word read right brings the cop a
 * step nearer; a word read wrong lets the robber get a step further and comes back later. The cop catching the
 * robber wins the round; the robber reaching the end of the road gets away, and the class plays again. Graded by the
 * teacher (or the reader) with the usual two buttons and keys; each grade says where the two stand and the next word.
 */
export function ChaseGame({ from }: { from: string }) {
  const { catalog } = useApp();
  const t = useT();
  const device = useDevice();
  const game = catalog.games.find((g) => g.key === "chase");
  const cfg = (game?.defaultConfig ?? {}) as { gapOptions?: number[]; defaultGap?: number };
  const [gap, setGap] = useState(cfg.defaultGap ?? 5);
  const [round, setRound] = useState(1);
  const { words: pool, ready } = useGameWords(from);
  const road = gap + ESCAPE_ROOM;
  // A new round or a new distance starts a new chase with the words as they are then: words leaving the bank while
  // the class plays do not restart it (state reset during render, not in an effect).
  const key = `${round}:${gap}`;
  const [deal, setDeal] = useState({ key: "", words: [] as Word[] });
  if (ready && pool.length && deal.key !== key) setDeal({ key, words: shuffled(pool, round) });
  const words = deal.key === key ? deal.words : [];
  const fresh = () => ({ key, queue: words, cop: 0, robber: gap, points: 0, right: 0, tries: 0 });
  const [run, setRun] = useState(fresh);
  if (run.key !== key || (!run.queue.length && words.length)) setRun(fresh());
  const now = run.key === key && run.queue.length ? run : fresh();
  // The chase as last graded, so two presses before the screen catches up are graded one after the other.
  const latest = useRef<typeof now | null>(null);
  const { queue, cop, robber, points, right, tries } = now;
  const rules = useScoring();
  const caught = cop >= robber;
  const escaped = robber >= road;
  const over = caught || escaped;
  const pal = game?.fillTokenKey.split(".")[2] ?? "mint";

  const grade = (result: "correct" | "wrong") => {
    const ahead = latest.current;
    const { queue, cop, robber, points, right, tries } =
      ahead && ahead.key === now.key && ahead.tries > now.tries ? ahead : now;
    if (!rules || !queue.length || cop >= robber || robber >= road) return;
    const gained = pointsFor(rules, { surface: "wordwall", cardTypeKey: queue[0].cardType, result });
    const [head, ...rest] = queue;
    // A word read wrong comes back later; once every word is read right, the round's words go round again.
    const left = result === "wrong" ? [...rest, head] : rest;
    const nextQueue = left.length ? left : words;
    const nextCop = cop + (result === "correct" ? 1 : 0);
    const nextRobber = robber + (result === "wrong" ? 1 : 0);
    const word = (w: Word | undefined) => (w ? spoken(w.segments) : "");
    announce(
      nextCop >= nextRobber
        ? t("chase.caught")
        : nextRobber >= road
          ? t("chase.escaped")
          : t(result === "correct" ? "chase.sayNearer" : "chase.sayFurther", {
              n: t.num(nextRobber - nextCop),
              word: word(nextQueue[0]),
            }),
    );
    if (nextCop >= nextRobber || nextRobber >= road)
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-chase-again]")?.focus());
    const next = {
      key,
      queue: nextQueue,
      cop: nextCop,
      robber: nextRobber,
      points: points + gained,
      right: right + (result === "correct" ? 1 : 0),
      tries: tries + 1,
    };
    latest.current = next;
    setRun(next);
    // A slip banks the word like any other miss; the points count toward the level.
    updateProfile(ensureProfile(device, catalog, t("profile.defaultName")).id, (p) => {
      const read = { itemId: head.id, bookPage: head.bookPage, segments: head.segments, result };
      const next = gameRead(p, rules, read, gained);
      return { ...next, badges: [...new Set([...p.badges, ...earnedBadges(next, catalog.badges)])] };
    });
  };
  const grading = !over && queue.length > 0;
  useGradeKeys(grading ? () => grade("correct") : undefined, grading ? () => grade("wrong") : undefined);

  const tools = cfg.gapOptions && (
    <Seg
      label={t("chase.gap")}
      value={String(gap)}
      onChange={(v) => setGap(Number(v))}
      options={cfg.gapOptions.map((n) => ({ value: String(n), label: t("chase.steps", { n: t.num(n) }) }))}
    />
  );
  if (!ready || !pool.length)
    return (
      <GameShell gameKey="chase" from={from}>
        <NoWords from={from} loading={!ready} />
      </GameShell>
    );

  const current = queue[0];
  return (
    <GameShell gameKey="chase" from={from} tools={tools} score={points} onNewRound={() => setRound(round + 1)}>
      <section className="nb-card nb-anim-rise nb-game-board nb-chase-card">
        {/* The road, start first: one cell per step, the cop and the robber on theirs, the robber's way out at its
            end. Seen only; the line under it says how far apart they are. */}
        <ol className="nb-chase-road" style={pillVars(pal)} aria-hidden="true">
          {Array.from({ length: road + 1 }, (_, k) => (
            <li key={k} className={`nb-chase-cell${k === road ? " nb-chase-out" : ""}`}>
              {k === Math.min(cop, road) && (
                <span className="nb-chase-token nb-chase-cop nb-tr-climb">
                  <Icon name="hand" size={28} tone="sky" />
                </span>
              )}
              {k === Math.min(robber, road) && !caught && (
                <span className="nb-chase-token nb-chase-robber nb-tr-climb">
                  <Icon name="chest" size={28} tone="salmon" />
                </span>
              )}
            </li>
          ))}
        </ol>
        {/* Said after each grade already (announce): not a live region too. */}
        <p className="nb-center nb-m0">
          {caught ? t("chase.caught") : escaped ? t("chase.escaped") : t("chase.apart", { n: t.num(robber - cop) })}
        </p>
        {over ? (
          <RoundEnd
            icon={caught ? "trophy" : "warning"}
            tone={caught ? pal : "peach"}
            title={caught ? t("chase.caught") : t("chase.escaped")}
            stats={[
              { icon: "check", tone: "lime", value: t.num(right), label: t("games.reportRight") },
              { icon: "star", tone: "yellow", value: t.num(points), label: t("ladder.points") },
              { icon: "review", tone: "peach", value: t.num(tries), label: t("ladder.tries") },
            ]}
            actions={
              <button
                type="button"
                data-chase-again=""
                className="nb-btn nb-btn-ok nb-btn-big"
                onClick={() => {
                  setRound(round + 1);
                  requestAnimationFrame(() => document.getElementById("nb-chase-grade")?.focus());
                }}
              >
                {t("chase.again")}
              </button>
            }
          />
        ) : (
          <>
            {current && (
              <div className="nb-chase-word">
                <Pill
                  segments={current.segments}
                  script={current.script}
                  card={current.card}
                  kind={current.kind}
                  palette="yellow"
                  size={44}
                />
              </div>
            )}
            <p className="nb-muted nb-center nb-m0">{t("chase.howTo")}</p>
            <div className="nb-row nb-row-btns nb-center">
              <GradeButtons keys="grade" focusId="nb-chase-grade" disabled={!queue.length} onGrade={grade} />
            </div>
          </>
        )}
      </section>
    </GameShell>
  );
}
