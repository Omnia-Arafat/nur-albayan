"use client";

import { useEffect, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useT } from "@/components/app/app-data";
import { useDir, useGradeKeys, GradePair } from "@/components/app/keys";
import { ariaKeys } from "@/modules/keyboard/keys";
import { useSetting, useSound } from "@/components/app/sound";
import { Icon } from "@/components/book/icon";
import { Pill, spoken } from "@/components/book/word";
import type { Player } from "@/modules/games/boards";

import { shuffled, useGameWords, type Word } from "./word-game";

/** The most moves a teacher may set between two questions. */
export const QUESTION_EVERY_MAX = 5;

type Asked = {
  /** The board the current turn started on, and the round: a new one starts a new turn. */
  step: unknown;
  game: number;
  /** The child's turns so far this round. */
  n: number;
  /** Words asked so far (the next one is the next in the shuffled list). */
  at: number;
  word: Word | null;
};

/**
 * Question mode for the board breaks (the teacher's setting games.questionMode): before every Nth move of the
 * child (games.questionEvery), a word of the lesson is shown to be read aloud, as in the challenge. The teacher
 * presses Correct, and the child plays; or Wrong, and the child loses that move (`skip` passes the turn).
 *
 * `step` is the board state: each move makes a new one, so a turn that starts on a new board is a new turn, even
 * when the same side moves again (a closed box, a sowing that ends in the store).
 */
export function useQuestion({
  from,
  turn,
  result,
  game,
  step,
  skip,
}: {
  from: string;
  turn: Player;
  result: unknown;
  game: number;
  step: unknown;
  skip: () => void;
}) {
  const on = useSetting<unknown>("games.questionMode", false) === true;
  const every = Math.min(
    QUESTION_EVERY_MAX,
    Math.max(1, Math.round(Number(useSetting("games.questionEvery", 1)) || 1)),
  );
  const { words } = useGameWords(from);
  const [seed] = useState(() => Math.floor(Math.random() * 1e6));
  const [asked, setAsked] = useState<Asked>({ step: null, game: -1, n: 0, at: 0, word: null });

  // A new turn of the child's (adjusted while rendering, as React advises, so the board never shows unguarded).
  const live = on && words.length > 0 && !result && turn === "x";
  if (live && (asked.step !== step || asked.game !== game)) {
    const n = asked.game === game ? asked.n : 0;
    const due = n % every === 0;
    const list = shuffled(words, seed);
    setAsked({
      step,
      game,
      n: n + 1,
      at: due ? asked.at + 1 : asked.at,
      word: due ? list[asked.at % list.length] : null,
    });
  }
  const word = live ? asked.word : null;
  const answer = (right: boolean) => {
    setAsked((a) => ({ ...a, word: null }));
    if (!right) skip();
  };
  return { word, answer };
}

/**
 * The question, over the board: the word large, read out to a screen reader, and the teacher's two buttons. The
 * Correct button takes focus, so the teacher can answer at once; after it, the board takes focus back.
 */
export function Question({ q, board }: { q: ReturnType<typeof useQuestion>; board: () => HTMLElement | null }) {
  const t = useT();
  const play = useSound();
  const right = useRef<HTMLButtonElement>(null);
  const w = q.word;
  const said = w ? spoken(w.segments) : "";
  useEffect(() => {
    if (!said) return;
    announce(t("break.q.ask", { word: said }));
    right.current?.focus();
  }, [said, t]);
  const dir = useDir();
  const done = (ok: boolean) => {
    play(ok ? "correct" : "again");
    announce(t(ok ? "break.q.rightSaid" : "break.q.wrongSaid"));
    q.answer(ok);
    // Back to the board: its cell, column or pit that takes Tab.
    requestAnimationFrame(() => board()?.querySelector<HTMLElement>('[tabindex="0"], button:not([disabled])')?.focus());
  };
  useGradeKeys(w ? () => done(true) : undefined, w ? () => done(false) : undefined);
  if (!w) return null;
  return (
    <section className="nb-break-question nb-anim-pop" aria-labelledby="nb-break-q-title">
      <h3 id="nb-break-q-title" className="nb-h3 nb-m0 nb-center">
        <Icon name="star" size={24} /> {t("break.q.title")}
      </h3>
      <p className="nb-m0 nb-center nb-muted">{t("break.q.read")}</p>
      <div className="nb-center">
        <Pill segments={w.segments} script={w.script} card={w.card} palette="yellow" size={56} />
      </div>
      <div className="nb-row nb-center nb-wrap">
        <GradePair
          right={
            <button
              ref={right}
              type="button"
              className="nb-btn nb-btn-ok nb-btn-big"
              aria-keyshortcuts={ariaKeys("grade.right", dir)}
              onClick={() => done(true)}
            >
              <Icon name="check" size={26} colours={{ fill: "color.surface", line: "color.surface" }} />{" "}
              {t("break.q.right")}
            </button>
          }
          wrong={
            <button
              type="button"
              className="nb-btn nb-btn-again nb-btn-big"
              aria-keyshortcuts={ariaKeys("grade.wrong", dir)}
              onClick={() => done(false)}
            >
              {t("break.q.wrong")}
            </button>
          }
        />
      </div>
    </section>
  );
}
