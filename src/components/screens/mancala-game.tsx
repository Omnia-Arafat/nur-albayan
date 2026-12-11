"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useT } from "@/components/app/app-data";
import { useSound } from "@/components/app/sound";
import { pillVars } from "@/components/book/word";
import type { Player } from "@/modules/games/boards";
import { emptyMancala, type Mancala, mancalaMove, mancalaResult, pitsOf, sow, STORE } from "@/modules/games/mancala";

import {
  type Break,
  Frame,
  SIDE,
  Setup,
  Status,
  StopButton,
  THINK_MS,
  toSetup,
  useBreak,
  useTally,
} from "./break-games";
import { Num } from "@/components/book/parts";

/**
 * Mancala, the seed-sowing game played the world over: against the computer (easy or smart) or the teacher, with
 * three or four seeds in each pit.
 *
 * The board runs in the reading direction: the child's row is below and sows toward their store at the end of the
 * line; the other row comes back above it toward the other store. Each pit is a button that says its number and
 * its seeds, so a reader can count the board pit by pit.
 */
export function MancalaGame({ from, embedded }: { from: string; embedded?: boolean }) {
  const t = useT();
  const b = useBreak("mancala", (cfg) => (cfg.sizes ?? [3, 4]).map(String));
  const label = (v: string) => t("mancala.size", { n: t.num(Number(v)) });
  return (
    <Frame embedded={embedded} gameKey="mancala" from={from}>
      {b.started ? <MancalaBoard key={b.size} b={b} /> : <Setup b={b} rule={t("mancala.rule")} sizeLabel={label} />}
    </Frame>
  );
}

const Disc = ({ p }: { p: Player }) => <span className="nb-disc" style={pillVars(SIDE[p])} aria-hidden="true" />;
/** A pit's place in its owner's row, counted in sowing order from 1. */
const pitNumber = (i: number) => (i < 7 ? i + 1 : i - 6);

function MancalaBoard({ b }: { b: Break }) {
  const t = useT();
  const sound = useSound();
  const seeds = Number(b.size) || 3;
  const [board, setBoard] = useState<Mancala>(() => emptyMancala(seeds));
  const [turn, setTurn] = useState<Player>(() => b.first(0));
  const [game, setGame] = useState(0);
  const [last, setLast] = useState(-1);
  const pits = useRef<(HTMLButtonElement | null)[]>([]);
  const result = mancalaResult(board);
  const tally = useTally(`${b.mode}:${b.level}`, game, result);
  const computerTurn = b.mode === "computer" && turn === "o" && !result;
  const name = (p: Player) => (p === "x" ? t("break.you") : t(`break.side.${b.mode}`));

  /** Sow a pit for `who`: ending in one's store keeps the turn; the reader hears the pit and what it did. */
  const play = (pit: number, who: Player) => {
    const r = sow(board, who, pit);
    const ended = mancalaResult(r.b);
    if (!ended) sound(r.extra || r.took ? "correct" : "tap");
    setBoard(r.b);
    setLast(r.last);
    if (!r.extra) setTurn(who === "x" ? "o" : "x");
    announce(
      [
        t("mancala.from", { name: name(who), n: t.num(pitNumber(pit)) }),
        r.took ? t("mancala.took", { k: t.num(r.took) }) : "",
        r.extra ? (who === "x" ? t("mancala.again.you") : t("mancala.again", { name: name(who) })) : "",
      ]
        .filter(Boolean)
        .join(". "),
    );
  };
  const answer = useEffectEvent(() => play(mancalaMove(board, b.level), "o"));
  useEffect(() => {
    if (!computerTurn) return;
    const id = setTimeout(answer, THINK_MS * 2);
    return () => clearTimeout(id);
  }, [computerTurn, board, b.level]);
  // The start button is gone once the game shows: the reader goes to the child's first pit.
  useEffect(() => pits.current[0]?.focus(), []);

  const press = (i: number) => {
    const owner: Player = i < 7 ? "x" : "o";
    if (result || computerTurn || owner !== turn) return;
    if (!board[i]) {
      announce(t("mancala.empty"));
      return;
    }
    play(i, owner);
  };
  const again = () => {
    setBoard(emptyMancala(seeds));
    setTurn(b.first(game + 1));
    setGame(game + 1);
    setLast(-1);
    requestAnimationFrame(() => pits.current[0]?.focus());
  };

  const store = (p: Player, col: number) => (
    <div
      className={`nb-mancala-store${last === STORE[p] ? " last" : ""}`}
      style={{ ...pillVars(SIDE[p]), gridColumn: col }}
    >
      {/* Whose store this is, shown; a reader hears it with the count below. */}
      <small className="nb-mancala-store-name" aria-hidden="true">
        {name(p)}
      </small>
      <Seeds n={board[STORE[p]]} />
      <b aria-hidden="true">
        <Num n={board[STORE[p]]} />
      </b>
      <span className="nb-sr-only">
        {p === "x"
          ? t("mancala.store.you", { k: t.num(board[6]) })
          : t("mancala.store", { name: name(p), k: t.num(board[13]) })}
      </span>
    </div>
  );
  const row = (p: Player) => (
    <div
      role="group"
      className="nb-contents"
      aria-label={p === "x" ? t("mancala.row.you") : t("mancala.row", { name: name(p) })}
    >
      {pitsOf(p).map((i) => {
        const off = Boolean(result) || computerTurn || turn !== p || !board[i];
        return (
          <button
            key={i}
            ref={(el) => {
              pits.current[i] = el;
            }}
            type="button"
            className={`nb-mancala-pit${last === i ? " last" : ""}`}
            // The other row runs back the other way, so each pit faces the one it can take.
            style={{ gridRow: p === "x" ? 2 : 1, gridColumn: p === "x" ? i + 2 : 14 - i }}
            aria-label={t("mancala.pit", { n: t.num(pitNumber(i)), k: t.num(board[i]) })}
            aria-disabled={off || undefined}
            onClick={() => press(i)}
          >
            <Seeds n={board[i]} />
            <b aria-hidden="true">
              <Num n={board[i]} />
            </b>
          </button>
        );
      })}
    </div>
  );
  return (
    <section className="nb-card nb-anim-rise nb-break-card">
      <Status
        turn={turn}
        result={result}
        mode={b.mode}
        mark={(p) => <Disc p={p} />}
        onAgain={again}
        onSetup={() => toSetup(b)}
        tally={tally}
        score={[board[6], board[13]]}
        rule={t("mancala.rule")}
      />
      <div className="nb-mancala" aria-label={t("break.board")} role="group">
        {store("o", 1)}
        {row("o")}
        {row("x")}
        {store("x", 8)}
      </div>
      {!result && <StopButton onSetup={() => toSetup(b)} />}
    </section>
  );
}

/** The seeds drawn as small dots (a full pit shows a dozen and its number says the rest). */
function Seeds({ n }: { n: number }) {
  return (
    <span className="nb-mancala-seeds" aria-hidden="true">
      {Array.from({ length: Math.min(n, 12) }, (_, k) => (
        <i key={k} />
      ))}
    </span>
  );
}
