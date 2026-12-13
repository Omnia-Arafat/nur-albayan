"use client";

import { useState } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { useDir, useGradeKeys, GradePair } from "@/components/app/keys";
import { ensureProfile } from "@/components/app/profiles";
import { useSetting, useSound } from "@/components/app/sound";
import { Icon } from "@/components/book/icon";
import { Num } from "@/components/book/parts";
import { Pill, pillVars, spoken } from "@/components/book/word";
import { bestKey, rewardFor, type Reward, type RewardGame, type RewardMode } from "@/modules/games/rewards";
import { ariaKeys } from "@/modules/keyboard/keys";
import { active } from "@/modules/progress/local";
import { updateProfile, useDevice } from "@/modules/progress/store";

import { HomeworkDoneNote, useHomework, useHomeworkDone } from "./homework-context";
import { GameShell, NoWords, paletteOf, shuffled, useGameWords, useGradeWord } from "./word-game";
import { RoundEnd } from "./stage";

/** One word's outcome: what its chest or fish held, or that it stayed shut (got away). */
type Haul = { id: string; reward: Reward | null };

/**
 * Treasure chests and fishing: the page's words one at a time; a word read right opens a chest (points or double
 * points) or lands a fish (small, medium or big), and a slip leaves the chest shut or lets the fish go. The round
 * ends after every word once; the learner's best score for this game and page is kept on the device.
 */
export function RewardHunt({ game, from }: { game: RewardGame; from: string }) {
  const { catalog } = useApp();
  const t = useT();
  const dir = useDir();
  const device = useDevice();
  const me = active(device);
  const play = useSound();
  const gradeWord = useGradeWord();
  const homework = useHomework();
  const mode: RewardMode = useSetting<string>("games.rewardMode", "random") === "fixed" ? "fixed" : "random";
  const meta = catalog.games.find((g) => g.key === game);
  const pal = paletteOf(meta?.fillTokenKey, game === "treasure" ? "yellow" : "sky");
  const { words, ready } = useGameWords(from);
  const [round, setRound] = useState(1);
  const deck = shuffled(words, round);
  const key = `${round}:${deck.map((w) => w.id).join(",")}`;
  const fresh = () => ({ key, hauls: [] as Haul[], score: 0, best: null as { was: number; now: number } | null });
  const [run, setRun] = useState(fresh);
  if (run.key !== key) setRun(fresh());
  const r = run.key === key ? run : fresh();
  const current = deck[r.hauls.length];
  const finished = deck.length > 0 && r.hauls.length === deck.length;
  useHomeworkDone(ready && finished);
  const last = r.hauls.at(-1);
  const right = r.hauls.filter((h) => h.reward).length;
  const prize = (rw: Reward) => t(`hunt.${rw.kind}`, { n: t.num(rw.points) });

  const grade = (result: "correct" | "wrong") => {
    if (!current) return;
    gradeWord(current, result);
    const reward = result === "correct" ? rewardFor(game, mode, current.id, round) : null;
    const hauls = [...r.hauls, { id: current.id, reward }];
    const score = r.score + (reward?.points ?? 0);
    const done = hauls.length === deck.length;
    const next = deck[hauls.length];
    let best = r.best;
    if (done) {
      const slot = bestKey(game, from);
      const was = me?.gameBest?.[slot] ?? 0;
      best = { was, now: Math.max(was, score) };
      if (score > was)
        updateProfile(ensureProfile(device, catalog, t("profile.defaultName")).id, (p) => ({
          ...p,
          gameBest: { ...p.gameBest, [slot]: Math.max(p.gameBest?.[slot] ?? 0, score) },
        }));
      play("finish");
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-hunt-again]")?.focus());
    }
    // What the chest or fish held, then the next word: said aloud, since the buttons keep focus.
    const said = reward ? t(`hunt.${game}.got`, { prize: prize(reward) }) : t(`hunt.${game}.missed`);
    announce(
      done
        ? `${said} ${t("hunt.end", { score: t.num(score), right: t.num(right + (reward ? 1 : 0)), total: t.num(deck.length) })}`
        : `${said} ${t("hunt.next", { word: next ? spoken(next.segments) : "" })}`,
    );
    setRun({ key, hauls, score, best });
  };
  const grading = Boolean(current);
  useGradeKeys(grading ? () => grade("correct") : undefined, grading ? () => grade("wrong") : undefined);

  if (!ready || !words.length)
    return (
      <GameShell gameKey={game} from={from}>
        <NoWords from={from} loading={!ready} />
      </GameShell>
    );

  const closedIcon = game === "treasure" ? "chest" : "fish";
  const openIcon = game === "treasure" ? "chest-open" : "fish";
  const fishSize = (rw: Reward) => (rw.kind === "big" ? 34 : rw.kind === "medium" ? 28 : 22);

  return (
    <GameShell
      gameKey={game}
      from={from}
      score={r.score}
      progress={{ done: r.hauls.length, total: deck.length }}
      busy={r.hauls.length > 0 && !finished}
      onNewRound={homework ? undefined : () => setRound(round + 1)}
    >
      <section className="nb-card nb-anim-rise nb-game-board nb-hunt-room" style={pillVars(pal)}>
        <p className="nb-muted nb-center nb-m0">{t(`games.howTo.${game}`)}</p>
        {/* The row of chests (or the catch): one per word, said as a list of what each held. */}
        <ol className={`nb-hunt-row nb-hunt-${game}`} aria-label={t(`hunt.${game}.row`)}>
          {deck.map((w, k) => {
            const h = r.hauls[k];
            const label = !h
              ? t(k === r.hauls.length ? `hunt.${game}.here` : `hunt.${game}.waiting`, { n: t.num(k + 1) })
              : h.reward
                ? t(`hunt.${game}.slotGot`, { n: t.num(k + 1), prize: prize(h.reward) })
                : t(`hunt.${game}.slotMissed`, { n: t.num(k + 1) });
            return (
              <li
                key={w.id}
                className={`nb-hunt-slot${h ? (h.reward ? " got nb-anim-pop" : " missed") : k === r.hauls.length ? " here" : ""}`}
                aria-label={label}
              >
                <Icon
                  name={h?.reward ? openIcon : closedIcon}
                  size={game === "fishing" && h?.reward ? fishSize(h.reward) : 26}
                  tone={h ? (h.reward ? pal : "gray") : pal}
                />
                {h?.reward && (
                  <span className="nb-hunt-points" aria-hidden="true">
                    <Num n={h.reward.points} />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        <p className="nb-hunt-said nb-center nb-m0" role="status">
          {last && (last.reward ? t(`hunt.${game}.got`, { prize: prize(last.reward) }) : t(`hunt.${game}.missed`))}
        </p>
        {current ? (
          <>
            <div className="nb-hunt-word">
              <Pill
                segments={current.segments}
                script={current.script}
                card={current.card}
                kind={current.kind}
                palette={pal}
                size={44}
              />
            </div>
            <div className="nb-row nb-row-btns nb-center">
              <GradePair
                right={
                  <button
                    type="button"
                    data-hunt-grade=""
                    className="nb-btn nb-btn-ok nb-btn-big"
                    aria-keyshortcuts={ariaKeys("grade.right", dir)}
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
                    onClick={() => grade("wrong")}
                  >
                    <Icon name="review" size={24} colours={{ fill: "color.surface", line: "color.surface" }} />{" "}
                    {t("lesson.again")}
                  </button>
                }
              />
            </div>
          </>
        ) : (
          finished && (
            <RoundEnd
              icon={game === "treasure" ? "chest-open" : "fish"}
              tone={pal}
              title={t("hunt.end", { score: t.num(r.score), right: t.num(right), total: t.num(deck.length) })}
              stats={[
                {
                  icon: "check",
                  tone: "lime",
                  value: t("ladder.of", { n: right, total: deck.length }),
                  label: t("games.reportRight"),
                },
                { icon: "star", tone: "yellow", value: t.num(r.score), label: t("ladder.points") },
              ]}
              actions={
                <button
                  type="button"
                  data-hunt-again=""
                  className="nb-btn nb-btn-ok nb-btn-big"
                  onClick={() => {
                    setRound(round + 1);
                    requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-hunt-grade]")?.focus());
                  }}
                >
                  {t("ladder.again")}
                </button>
              }
            >
              {r.best && (
                <p className="nb-m0 nb-center">
                  {r.best.was > 0 && r.score > r.best.was
                    ? t("hunt.newBest", { n: t.num(r.score), was: t.num(r.best.was) })
                    : t("hunt.best", { n: t.num(r.best.now) })}
                </p>
              )}
              <HomeworkDoneNote finished />
            </RoundEnd>
          )
        )}
      </section>
    </GameShell>
  );
}
