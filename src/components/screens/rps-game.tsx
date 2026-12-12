"use client";

import { useEffect, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useT } from "@/components/app/app-data";
import { useDir, useShortcuts } from "@/components/app/keys";
import { useSound } from "@/components/app/sound";
import { Icon } from "@/components/book/icon";
import { Num } from "@/components/book/parts";
import { pillVars } from "@/components/book/word";
import { ariaKeys } from "@/modules/keyboard/keys";
import { type Hand, HANDS, outcome, type Outcome, randomHand } from "@/modules/games/rps";

import { type Break, Frame, SIDE, Setup, StopButton, toSetup, useBreak } from "./break-games";

const TONE: Record<Hand, string> = { rock: "lavender", paper: "sky", scissors: "mint" };

/**
 * Rock, paper, scissors: a break of a few quick rounds (1, 3 or 5, picked on the start screen). Against the
 * computer the child picks and the computer picks at random. Against the teacher, on a shared screen the child
 * cannot click: both call their hand out on three, then the teacher enters the child's pick and their own; the
 * first stays hidden until the second is in. Keys 7, 8 and 9 pick rock, paper and scissors.
 */
export function RockPaperScissors({ from, embedded }: { from: string; embedded?: boolean }) {
  const t = useT();
  const b = useBreak("rps", (cfg) => (cfg.rounds ?? [3, 1, 5]).map(String));
  const label = (v: string) => t("rps.rounds", { n: t.num(Number(v)) });
  return (
    <Frame embedded={embedded} gameKey="rps" from={from}>
      {b.started ? (
        <RpsBoard key={`${b.size}:${b.mode}`} b={b} />
      ) : (
        <Setup
          b={b}
          rule={t("rps.rule")}
          sizeLabel={label}
          sizeTitle={t("rps.roundsTitle")}
          levels={false}
          starter={false}
        />
      )}
    </Frame>
  );
}

type Round = { me: Hand; them: Hand; result: Outcome };

function RpsBoard({ b }: { b: Break }) {
  const t = useT();
  const dir = useDir();
  const sound = useSound();
  const total = Number(b.size) || 3;
  const teacher = b.mode === "teacher";
  const [rounds, setRounds] = useState<Round[]>([]);
  const [game, setGame] = useState(0);
  // Against the teacher: the child's pick, entered first and kept hidden until the teacher's is in.
  const [mine, setMine] = useState<Hand | null>(null);
  const first = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const done = rounds.length >= total;
  const last = rounds[rounds.length - 1];
  // Between rounds the last result stays up until "next round" is pressed.
  const [waiting, setWaiting] = useState(false);
  const wins = rounds.filter((r) => r.result === "win").length;
  const losses = rounds.filter((r) => r.result === "lose").length;
  const them = t(`break.side.${b.mode}`);
  const hand = (h: Hand) => t(`rps.hand.${h}`);
  const step: "me" | "them" | "wait" | "end" = done ? "end" : waiting ? "wait" : teacher && mine ? "them" : "me";

  useEffect(() => first.current?.focus(), [game]);

  const play = (me: Hand, other: Hand) => {
    const result = outcome(me, other);
    const all = [...rounds, { me, them: other, result }];
    setRounds(all);
    setMine(null);
    const end = all.length >= total;
    const w = all.filter((r) => r.result === "win").length;
    const l = all.filter((r) => r.result === "lose").length;
    const said = [
      t("rps.picked", { me: hand(me), name: them, them: hand(other) }),
      result === "draw"
        ? t("rps.roundDraw")
        : result === "win"
          ? t("rps.roundWin", { a: hand(me), b: hand(other) })
          : t("rps.roundLose", { a: hand(other), b: hand(me), name: them }),
      t("rps.score", { a: t.num(w), name: them, b: t.num(l) }),
      end ? (w > l ? t("rps.endWin") : w < l ? t("rps.endLose", { name: them }) : t("rps.endDraw")) : "",
    ];
    announce(said.filter(Boolean).join(". "));
    if (end) sound(w > l ? "win" : w < l ? "again" : "draw");
    else sound(result === "win" ? "correct" : result === "draw" ? "draw" : "tap");
    if (!end) setWaiting(true);
    requestAnimationFrame(() => next.current?.focus());
  };
  const pick = (h: Hand) => {
    if (step === "me" && !teacher) return play(h, randomHand());
    if (step === "me") {
      setMine(h);
      sound("tap");
      announce(t("rps.mineIn", { name: them }));
      return;
    }
    if (step === "them" && mine) play(mine, h);
  };
  const nextRound = () => {
    setWaiting(false);
    requestAnimationFrame(() => first.current?.focus());
  };
  const again = () => {
    setRounds([]);
    setMine(null);
    setWaiting(false);
    setGame(game + 1);
  };
  const picking = step === "me" || step === "them";
  useShortcuts(
    picking
      ? { "rps.rock": () => pick("rock"), "rps.paper": () => pick("paper"), "rps.scissors": () => pick("scissors") }
      : {},
  );

  const ending = wins > losses ? t("rps.endWin") : wins < losses ? t("rps.endLose", { name: them }) : t("rps.endDraw");
  const prompt =
    step === "me"
      ? teacher
        ? t("rps.enterMine")
        : t("rps.pick")
      : step === "them"
        ? t("rps.enterTheirs", { name: them })
        : step === "wait" && last
          ? last.result === "draw"
            ? t("rps.roundDraw")
            : last.result === "win"
              ? t("rps.roundWin", { a: hand(last.me), b: hand(last.them) })
              : t("rps.roundLose", { a: hand(last.them), b: hand(last.me), name: them })
          : ending;
  const sides = (
    <div className="nb-versus" aria-hidden="true">
      <span className="nb-break-side on" style={{ ...pillVars(SIDE.x), order: 0 }}>
        {t("break.you")}
      </span>
      <b className="nb-versus-score">
        <span>
          <Num n={wins} />
        </span>
        <span className="nb-muted">:</span>
        <span>
          <Num n={losses} />
        </span>
      </b>
      <span className="nb-break-side" style={{ ...pillVars(SIDE.o), order: 2 }}>
        {them}
      </span>
    </div>
  );
  return (
    <section className="nb-card nb-anim-rise nb-break-card nb-rps">
      {sides}
      <p className="nb-m0 nb-center nb-muted">
        {t("rps.roundOf", { n: t.num(Math.min(total, rounds.length + (done ? 0 : 1))), all: t.num(total) })}
      </p>
      {(step === "wait" || step === "end") && last && (
        <div className="nb-rps-reveal nb-anim-pop" aria-hidden="true">
          <span className="nb-rps-hand" style={pillVars(TONE[last.me])}>
            {last.result === "win" && <Icon name="crown" size={28} />}
            <Icon name={last.me} size={56} />
            <b>{t("break.you")}</b>
          </span>
          {/* The winner wears the crown; a sign between the hands would read backwards in one direction or the other. */}
          {last.result === "draw" && <b className="nb-rps-vs">=</b>}
          <span className="nb-rps-hand" style={pillVars(TONE[last.them])}>
            {last.result === "lose" && <Icon name="crown" size={28} />}
            <Icon name={last.them} size={56} />
            <b>{them}</b>
          </span>
        </div>
      )}
      <p className={`nb-m0 nb-center nb-break-text${done ? " nb-anim-pop" : ""}`}>
        {done && wins > losses && <Icon name="crown" size={28} />} <b>{prompt}</b>
      </p>
      {teacher && step === "them" && (
        // The child's pick is in, but hidden: the child is watching the shared screen.
        <p className="nb-m0 nb-center nb-muted">
          <Icon name="check" size={20} /> {t("rps.mineHidden")}
        </p>
      )}
      {picking && (
        <div className="nb-rps-hands" role="group" aria-label={prompt}>
          {HANDS.map((h, i) => (
            <button
              key={h}
              ref={i === 0 ? first : undefined}
              type="button"
              className="nb-btn nb-btn-big nb-rps-pick nb-tr-press"
              style={pillVars(TONE[h])}
              aria-keyshortcuts={ariaKeys(`rps.${h}`, dir)}
              onClick={() => pick(h)}
            >
              <Icon name={h} size={44} /> {hand(h)} <kbd className="nb-kbd">{ariaKeys(`rps.${h}`, dir)}</kbd>
            </button>
          ))}
        </div>
      )}
      {step === "wait" && (
        <button ref={next} type="button" className="nb-btn nb-btn-ok nb-btn-big nb-self-center" onClick={nextRound}>
          {t("rps.next")}
        </button>
      )}
      {step === "end" && (
        <div className="nb-row nb-center nb-wrap">
          <button ref={next} type="button" className="nb-btn nb-btn-ok nb-btn-big" onClick={again}>
            {t("break.again")}
          </button>
          <button type="button" className="nb-btn nb-btn-soft nb-btn-big" onClick={() => toSetup(b)}>
            <Icon name="tools" /> {t("break.settings")}
          </button>
        </div>
      )}
      {!done && <StopButton onSetup={() => toSetup(b)} />}
    </section>
  );
}
