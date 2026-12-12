"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useT } from "@/components/app/app-data";
import { useSound } from "@/components/app/sound";
import { pillVars } from "@/components/book/word";
import type { Player } from "@/modules/games/boards";
import { lessMotion } from "@/components/app/less-motion";
import {
  emptyMancala,
  type Mancala,
  mancalaMove,
  mancalaResult,
  opposite,
  pitsOf,
  sow,
  sowSteps,
  STORE,
} from "@/modules/games/mancala";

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
import { Question, useQuestion } from "./break-question";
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
      {b.started ? (
        <MancalaBoard key={b.size} b={b} from={from} />
      ) : (
        <Setup b={b} rule={t("mancala.rule")} sizeLabel={label} />
      )}
    </Frame>
  );
}

const Disc = ({ p }: { p: Player }) => <span className="nb-disc" style={pillVars(SIDE[p])} aria-hidden="true" />;
/** A pit's place in its owner's row, counted in sowing order from 1. */
const pitNumber = (i: number) => (i < 7 ? i + 1 : i - 6);
/** How long each seed takes to land when a sowing is shown seed by seed, and how long a capture flashes. */
const SEED_MS = 150;
const TAKE_MS = 420;

function MancalaBoard({ b, from }: { b: Break; from: string }) {
  const t = useT();
  const sound = useSound();
  const seeds = Number(b.size) || 3;
  const [board, setBoard] = useState<Mancala>(() => emptyMancala(seeds));
  const [turn, setTurn] = useState<Player>(() => b.first(0));
  const [game, setGame] = useState(0);
  const [last, setLast] = useState(-1);
  const pits = useRef<(HTMLButtonElement | null)[]>([]);
  // A sowing being shown seed by seed: the board as it stands, the pit a seed just reached, and a capture's pits.
  const [shown, setShown] = useState<{ b: Mancala; at: number; took?: number[] } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  // The pit under the pointer or focus: the pit its last seed would reach is lit before the child plays.
  const [aim, setAim] = useState<number | null>(null);
  const busy = shown !== null;
  const result = mancalaResult(board);
  const tally = useTally(`${b.mode}:${b.level}`, game, result);
  const computerTurn = b.mode === "computer" && turn === "o" && !result;
  const q = useQuestion({ from, turn, result, game, step: board, skip: () => setTurn("o") });
  const asking = Boolean(q.word);
  const view = shown?.b ?? board;
  const name = (p: Player) => (p === "x" ? t("break.you") : t(`break.side.${b.mode}`));

  /** Sow a pit for `who`: ending in one's store keeps the turn; the reader hears the pit and what it did. */
  const play = (pit: number, who: Player) => {
    const r = sow(board, who, pit);
    setAim(null);
    if (lessMotion()) return finish(pit, who, r);
    // Seed by seed, then the captured pits flash, then the board settles; the reader hears it all at the end.
    const steps = sowSteps(board, who, pit);
    const at = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));
    // The first seed shows at once, so a quick second tap finds the move already under way.
    setShown(steps[0]);
    steps.slice(1).forEach((step, k) => at((k + 1) * SEED_MS, () => setShown(step)));
    let end = steps.length * SEED_MS;
    if (r.took) {
      const final = steps[steps.length - 1];
      at(end, () => setShown({ ...final, took: [r.last, opposite(r.last)] }));
      end += TAKE_MS;
    }
    at(end, () => {
      timers.current = [];
      setShown(null);
      finish(pit, who, r);
    });
  };
  const finish = (pit: number, who: Player, r: ReturnType<typeof sow>) => {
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
    if (!computerTurn || busy) return;
    const id = setTimeout(answer, THINK_MS * 2);
    return () => clearTimeout(id);
  }, [computerTurn, busy, board, b.level]);
  // The start button is gone once the game shows: the reader goes to the child's first pit.
  useEffect(() => pits.current[0]?.focus(), []);

  const press = (i: number) => {
    const owner: Player = i < 7 ? "x" : "o";
    if (result || computerTurn || busy || owner !== turn) return;
    if (!board[i]) {
      announce(t("mancala.empty"));
      return;
    }
    play(i, owner);
  };
  const again = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setShown(null);
    setBoard(emptyMancala(seeds));
    setTurn(b.first(game + 1));
    setGame(game + 1);
    setLast(-1);
    requestAnimationFrame(() => pits.current[0]?.focus());
  };

  const aimed = aim !== null && !busy && !result && !computerTurn && board[aim] ? sow(board, turn, aim) : null;
  /** The classes that show a pit or store being sown into, captured from, or aimed at. */
  const marks = (i: number) =>
    [
      shown ? (shown.at === i ? " sowing" : "") : last === i ? " last" : "",
      shown?.took?.includes(i) ? " taking" : "",
      aimed?.last === i ? (aimed.extra ? " aim again" : " aim") : "",
    ].join("");
  const store = (p: Player, col: number) => (
    <div className={`nb-mancala-store${marks(STORE[p])}`} style={{ ...pillVars(SIDE[p]), gridColumn: col }}>
      {/* Whose store this is, shown; a reader hears it with the count below. */}
      <small className="nb-mancala-store-name" aria-hidden="true">
        {name(p)}
      </small>
      <Seeds n={view[STORE[p]]} />
      <b aria-hidden="true">
        <Num n={view[STORE[p]]} />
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
        const off = Boolean(result) || computerTurn || asking || busy || turn !== p || !board[i];
        return (
          <button
            key={i}
            ref={(el) => {
              pits.current[i] = el;
            }}
            type="button"
            className={`nb-mancala-pit${marks(i)}`}
            // The other row runs back the other way, so each pit faces the one it can take.
            style={{ gridRow: p === "x" ? 2 : 1, gridColumn: p === "x" ? i + 2 : 14 - i }}
            aria-label={t("mancala.pit", { n: t.num(pitNumber(i)), k: t.num(board[i]) })}
            aria-disabled={off || undefined}
            onClick={() => press(i)}
            onPointerEnter={(e) => e.pointerType === "mouse" && !off && setAim(i)}
            onPointerLeave={() => setAim(null)}
            onFocus={() => !off && setAim(i)}
            onBlur={() => setAim(null)}
          >
            <Seeds n={view[i]} />
            <b aria-hidden="true">
              <Num n={view[i]} />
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
      <Question q={q} board={() => document.querySelector(".nb-break-card")} />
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
        <i key={k} data-tone={k % 3} />
      ))}
    </span>
  );
}
