"use client";

import { useToolUse } from "@/components/app/usage";
import { type RefObject, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";

import { announce } from "@/components/app/announce";

import { useSound } from "@/components/app/sound";
import { useApp, useT } from "@/components/app/app-data";
import { Seg } from "@/components/book/controls";
import { Num } from "@/components/book/parts";
import { Icon } from "@/components/book/icon";
import { Pill, pillVars, spoken } from "@/components/book/word";
import {
  c4Move,
  c4Result,
  type Cell,
  type Difficulty,
  drop,
  emptyGrid,
  type Grid,
  landing,
  type Player,
  xoMove,
  xoResult,
} from "@/modules/games/boards";

import { Question, useQuestion } from "./break-question";
import { GameShell, NoWords, shuffled, useGameWords } from "./word-game";

/**
 * The breaks between lessons: tic-tac-toe, Connect 4 and the memory game. They are rest, not
 * practice, so they give no points. The board games play against the computer (easy or smart) or
 * against the teacher on the same screen, on a board size the player picks, and keep the score of the
 * rounds played; the memory game keeps the best number of tries.
 */
export type Mode = "computer" | "teacher" | "solo";
type Starter = "me" | "them" | "alternate";
const STARTERS: Starter[] = ["alternate", "me", "them"];
type BreakConfig = {
  modes?: Mode[];
  difficulties?: Difficulty[];
  rows?: number;
  cols?: number;
  pairs?: number;
  /** Tic-tac-toe: the sides of the boards offered (3: three in a row wins; larger: four). */
  sizes?: number[];
  /** Connect 4: the boards offered, "rows x cols". */
  boards?: string[];
  /** Memory: the numbers of pairs offered. */
  pairsOptions?: number[];
  /** Rock, paper, scissors: the numbers of rounds offered. */
  rounds?: number[];
};

/** On its own page a break has the games frame; inside a lesson it is just the board and its tools. */
export function Frame({
  embedded,
  gameKey,
  from,
  tools,
  children,
}: {
  embedded?: boolean;
  gameKey: string;
  from: string;
  tools?: React.ReactNode;
  children: React.ReactNode;
}) {
  if (!embedded)
    return (
      <GameShell gameKey={gameKey} from={from} tools={tools}>
        {children}
      </GameShell>
    );
  return (
    <div className="nb-stack-lg">
      {tools && <div className="nb-row nb-center">{tools}</div>}
      {children}
    </div>
  );
}

/** Pause before the computer answers, so its move reads as a turn rather than a jump. */
export const THINK_MS = 450;
export const SIDE: Record<Player, string> = { x: "pink", o: "sky" };

export function useBreak(key: string, sizesOf: (cfg: BreakConfig) => string[] = () => []) {
  useToolUse(`game.${key}`);
  const { catalog } = useApp();
  const cfg = (catalog.games.find((g) => g.key === key)?.defaultConfig ?? {}) as BreakConfig;
  const modes = cfg.modes ?? ["computer", "teacher"];
  const levels = cfg.difficulties ?? ["easy", "smart"];
  const sizes = [...new Set(sizesOf(cfg))];
  const [mode, setMode] = useState<Mode>(modes[0]);
  const [level, setLevel] = useState<Difficulty>(levels[0]);
  const [picked, setSize] = useState(sizes[0] ?? "");
  const size = sizes.includes(picked) ? picked : (sizes[0] ?? "");
  const [starter, setStarter] = useState<Starter>("alternate");
  // The board games open on their start screen; the game shows once an opponent is picked.
  const [started, setStarted] = useState(false);
  /** Who moves first in round `game` (0, 1, ...): the child, the other side, or each in turn. */
  const first = (game: number): Player =>
    starter === "me" ? "x" : starter === "them" ? "o" : game % 2 === 0 ? "x" : "o";
  return {
    cfg,
    modes,
    levels,
    mode,
    setMode,
    level,
    setLevel,
    sizes,
    size,
    setSize,
    starter,
    setStarter,
    started,
    setStarted,
    first,
  };
}
export type Break = ReturnType<typeof useBreak>;

/**
 * The start screen of a board game: the rule in one line, a big button for each opponent (the most common choice
 * is one press away), and the settings folded under one button, with what they are now in a line above it.
 */
export function Setup({
  b,
  rule,
  sizeLabel,
  sizeTitle,
  levels = true,
  starter = true,
}: {
  b: Break;
  rule: string;
  sizeLabel: (v: string) => string;
  /** What the size choice is called, when not a board size (the number of rounds, say). */
  sizeTitle?: string;
  /** Whether the computer's level and who starts are offered (a game of chance has neither). */
  levels?: boolean;
  starter?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  // Who starts only matters with two sides.
  const duo = starter && b.modes.some((m) => m !== "solo");
  const summary = [
    levels && b.modes.includes("computer") && t("break.summary.level", { v: t(`break.level.${b.level}`) }),
    b.sizes.length > 1 && (sizeTitle ? sizeLabel(b.size) : t("break.summary.size", { v: sizeLabel(b.size) })),
    duo && t("break.summary.starter", { v: t(`break.starter.${b.starter}`) }),
  ].filter(Boolean);
  return (
    <section className="nb-card nb-anim-rise nb-break-card nb-break-setup">
      <p className="nb-m0 nb-center nb-break-text">
        <b>{rule}</b>
      </p>
      <div className="nb-break-choices">
        {b.modes.map((m) => (
          <button
            key={m}
            type="button"
            className={`nb-btn nb-btn-big nb-break-choice ${m === b.modes[0] ? "nb-btn-ok" : "nb-btn-soft"}`}
            onClick={() => {
              b.setMode(m);
              b.setStarted(true);
            }}
          >
            <Icon name="play" /> {t(`break.start.${m}`)}
          </button>
        ))}
      </div>
      <p className="nb-m0 nb-center nb-muted">{summary.join(t("a11y.sep"))}</p>
      <button
        type="button"
        className="nb-btn nb-btn-quiet nb-self-center"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name="tools" /> {t("break.settings")}
      </button>
      {open && (
        <div className="nb-row nb-center nb-wrap nb-break-settings">
          {levels && b.modes.includes("computer") && (
            <Seg
              label={t("break.level")}
              value={b.level}
              onChange={b.setLevel}
              options={b.levels.map((l) => ({ value: l, label: t(`break.level.${l}`) }))}
            />
          )}
          {b.sizes.length > 1 && (
            <Seg
              label={sizeTitle ?? t("break.size")}
              value={b.size}
              onChange={b.setSize}
              options={b.sizes.map((v) => ({ value: v, label: sizeLabel(v) }))}
            />
          )}
          {duo && (
            <Seg
              label={t("break.starter")}
              value={b.starter}
              onChange={b.setStarter}
              options={STARTERS.map((v) => ({ value: v, label: t(`break.starter.${v}`) }))}
            />
          )}
        </div>
      )}
    </section>
  );
}

/** Back to the start screen (the reader lands on its first button). */
export function toSetup(b: Break) {
  b.setStarted(false);
  requestAnimationFrame(() => document.querySelector<HTMLElement>(".nb-break-choice")?.focus());
}

export type Result = { winner: Player } | "draw" | null;
type Tally = { scope: string; game: number; x: number; o: number; draw: number };

/**
 * The score of the rounds played on this board, counted once per round as it ends. A new opponent or level starts
 * the count again (a new board size remounts the board, which does the same).
 */
export function useTally(scope: string, game: number, result: Result): Tally {
  const zero: Tally = { scope, game: -1, x: 0, o: 0, draw: 0 };
  const [tally, setTally] = useState<Tally>(zero);
  let cur = tally.scope === scope ? tally : zero;
  if (result && cur.game !== game) {
    const side = result === "draw" ? "draw" : result.winner;
    cur = { ...cur, game, [side]: cur[side] + 1 };
  }
  if (cur !== tally) setTally(cur);
  return cur;
}

/** Whose turn it is, or how the game ended, with the two sides' marks. */
export function Status({
  turn,
  result,
  mode,
  mark,
  onAgain,
  onSetup,
  line,
  tally,
  rule,
  score,
}: {
  turn: Player;
  result: Result;
  mode: Mode;
  mark: (p: Player) => React.ReactNode;
  onAgain: () => void;
  onSetup: () => void;
  /** The winning line in words (row and column of each cell), read after "you win". */
  line?: string;
  tally: Tally;
  /** The rule in a line, shown under the sides. */
  rule?: string;
  /** What the versus bar shows between the sides, when not the rounds won (the boxes of this round, say). */
  score?: [number, number];
}) {
  const t = useT();
  const play = useSound();
  const ended = result === "draw" ? "draw" : result ? result.winner : null;
  useEffect(() => {
    if (ended) play(ended === "draw" ? "draw" : ended === "x" ? "win" : "again");
  }, [ended, play]);
  const name = (p: Player) => (p === "x" ? t("break.you") : t(`break.side.${mode}`));
  const text =
    result === "draw"
      ? t("break.draw")
      : result
        ? result.winner === "x"
          ? t("break.youWin")
          : t("break.theyWin", { name: name(result.winner) })
        : turn === "x"
          ? t("break.yourTurn")
          : t("break.turnOf", { name: name(turn) });
  return (
    <div className="nb-break-status">
      <p className="nb-sr-only">{t("break.versus", { a: name("x"), b: name("o") })}</p>
      {/* The two sides face each other with the score between them; the side to move is lit. */}
      <div className="nb-versus" aria-hidden="true">
        {(["x", "o"] as const).map((p) => (
          <span
            key={p}
            className={`nb-break-side${!result && turn === p ? " on" : ""}`}
            style={{ ...pillVars(SIDE[p]), order: p === "x" ? 0 : 2 }}
          >
            {mark(p)} {name(p)}
          </span>
        ))}
        <b className="nb-versus-score">
          <span>
            <Num n={score ? score[0] : tally.x} />
          </span>
          <span className="nb-muted">:</span>
          <span>
            <Num n={score ? score[1] : tally.o} />
          </span>
        </b>
      </div>
      {tally.draw > 0 && <p className="nb-m0 nb-center nb-muted">{t("break.draws", { n: t.num(tally.draw) })}</p>}
      {rule && <p className="nb-m0 nb-center nb-muted">{rule}</p>}
      <p className={`nb-m0 nb-center nb-break-text${result ? " nb-anim-pop" : ""}`} role="status">
        {result && result !== "draw" && result.winner === "x" && <Icon name="crown" size={28} />} <b>{text}</b>
        {line && <span className="nb-sr-only"> {line}</span>}
        {result && (
          <span className="nb-sr-only">
            {" "}
            {t("break.score", {
              a: name("x"),
              x: t.num(tally.x),
              b: name("o"),
              o: t.num(tally.o),
              d: t.num(tally.draw),
            })}
          </span>
        )}
      </p>
      {result && (
        <div className="nb-row nb-center nb-wrap">
          <button type="button" className="nb-btn nb-btn-ok nb-btn-big" onClick={onAgain}>
            {t("break.again")}
          </button>
          <button type="button" className="nb-btn nb-btn-soft nb-btn-big" onClick={onSetup}>
            <Icon name="tools" /> {t("break.settings")}
          </button>
        </div>
      )}
    </div>
  );
}

/** Under the board while a round is on: leave it for the start screen. */
export function StopButton({ onSetup }: { onSetup: () => void }) {
  const t = useT();
  return (
    <button type="button" className="nb-btn nb-btn-soft nb-self-center" onClick={onSetup}>
      <Icon name="stop" /> {t("break.stop")}
    </button>
  );
}

/** Drawn marks (no letters or emoji): two crossed bars, or a ring. */
/** X or O as pen strokes; `drawn` draws them in, stroke after stroke, as a hand would on paper. */
const XoMark = ({ p, drawn }: { p: Player; drawn?: boolean }) => (
  <span className={`nb-xo-mark ${p}`} aria-hidden="true">
    <svg viewBox="0 0 100 100" focusable="false">
      {p === "x" ? (
        <>
          <path d="M24 24 76 76" pathLength={1} className={drawn ? "nb-anim-stroke" : undefined} />
          <path d="M76 24 24 76" pathLength={1} className={drawn ? "nb-anim-stroke nb-stroke-2" : undefined} />
        </>
      ) : (
        <path
          d="M50 18a32 32 0 1 1 0 64a32 32 0 1 1 0-64"
          pathLength={1}
          className={drawn ? "nb-anim-stroke" : undefined}
        />
      )}
    </svg>
  </span>
);

/**
 * The pen line drawn through a winning row, over the board: from the centre of one end cell to the other. It is
 * only seen; the status line says the cells in words.
 */
export function Strike({
  board,
  line,
  cell,
}: {
  board: RefObject<HTMLElement | null>;
  line: number[];
  cell: (i: number) => HTMLElement | null | undefined;
}) {
  const [at, setAt] = useState<{ w: number; h: number; a: number[]; b: number[] } | null>(null);
  const measure = useEffectEvent(() => {
    const box = board.current?.getBoundingClientRect();
    const pts = line.flatMap((i) => {
      const r = cell(i)?.getBoundingClientRect();
      return r && box ? [[r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top]] : [];
    });
    if (!box || pts.length < 2) return setAt(null);
    // The two cells furthest apart are the ends of the row, whatever order the row was given in.
    let best = [pts[0], pts[1]];
    let far = -1;
    for (const p of pts)
      for (const q of pts) {
        const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
        if (d > far) [far, best] = [d, [p, q]];
      }
    setAt({ w: box.width, h: box.height, a: best[0], b: best[1] });
  });
  const key = line.join(",");
  // The board is measured once it is observed, and again whenever its size changes.
  useLayoutEffect(() => {
    const el = board.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, [board, key]);
  if (!at) return null;
  return (
    <svg className="nb-strike" viewBox={`0 0 ${at.w} ${at.h}`} aria-hidden="true" focusable="false">
      <line x1={at.a[0]} y1={at.a[1]} x2={at.b[0]} y2={at.b[1]} pathLength={1} className="nb-anim-stroke" />
    </svg>
  );
}

export function TicTacToe({ from, embedded }: { from: string; embedded?: boolean }) {
  const t = useT();
  const b = useBreak("xo", (cfg) => (cfg.sizes ?? [3, 5]).map(String));
  const label = (v: string) => t("break.size.square", { n: t.num(Number(v)) });
  return (
    <Frame embedded={embedded} gameKey="xo" from={from}>
      {b.started ? (
        <XoBoard key={b.size} b={b} from={from} />
      ) : (
        <Setup b={b} rule={t("break.goal", { k: t.num(Number(b.size) === 3 ? 3 : 4) })} sizeLabel={label} />
      )}
    </Frame>
  );
}

/** One board size: a new size starts a fresh board and score. */
function XoBoard({ b, from }: { b: Break; from: string }) {
  const t = useT();
  const sound = useSound();
  const size = Number(b.size) || 3;
  // Three in a row on the small board; four on a larger one, where three would come too easily.
  const k = size === 3 ? 3 : 4;
  const n = size * size;
  const [board, setBoard] = useState<Cell[]>(() => Array(n).fill(null));
  const [turn, setTurn] = useState<Player>(() => b.first(0));
  const [game, setGame] = useState(0);
  // The cell that takes Tab (the board is one stop; the arrows move inside it).
  const [at, setAt] = useState(0);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const boardRef = useRef<HTMLDivElement>(null);
  const result = xoResult(board, k);
  const tally = useTally(`${b.mode}:${b.level}`, game, result);
  const computerTurn = b.mode === "computer" && turn === "o" && !result;
  const q = useQuestion({ from, turn, result, game, step: board, skip: () => setTurn("o") });
  const asking = Boolean(q.word);
  const where = (i: number) => t("break.at", { r: t.num(Math.floor(i / size) + 1), c: t.num((i % size) + 1) });
  const sideName = (p: Player) => (p === "x" ? t("break.you") : t(`break.side.${b.mode}`));
  /** Put a mark down; a soft tap unless the move ends the round (the round's own sound plays then). */
  const place = (cur: Cell[], i: number, p: Player) => {
    const next = cur.map((c, j) => (j === i ? p : c));
    if (!xoResult(next, k)) sound("tap");
    return next;
  };

  // A sighted child sees where the computer played; a reader hears it.
  const tell = useEffectEvent((i: number) => {
    setBoard(place(board, i, "o"));
    announce(t("break.moved", { name: t("break.side.computer"), at: where(i) }));
  });
  useEffect(() => {
    if (!computerTurn) return;
    const id = setTimeout(() => {
      tell(xoMove(board, "o", b.level, Math.random, k));
      setTurn("x");
    }, THINK_MS);
    return () => clearTimeout(id);
  }, [computerTurn, board, b.level, k]);

  const play = (i: number) => {
    if (board[i] || result || computerTurn || asking) return;
    setBoard(place(board, i, turn));
    setTurn(turn === "x" ? "o" : "x");
  };
  const again = () => {
    setBoard(Array(n).fill(null));
    setTurn(b.first(game + 1));
    setGame(game + 1);
    setAt(0);
    // The button that started the new game is gone: the reader goes back to the board.
    requestAnimationFrame(() => cells.current[0]?.focus());
  };
  // The start button is gone once the game shows: the reader goes to the board.
  useEffect(() => cells.current[0]?.focus(), []);
  /** Arrow keys move between the cells, as in any grid (left and right follow the reading direction). */
  const move = (e: React.KeyboardEvent, i: number) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const step: Record<string, number> = {
      ArrowUp: -size,
      ArrowDown: size,
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
      Home: -(i % size),
      End: size - 1 - (i % size),
    };
    const d = step[e.key];
    if (d === undefined) return;
    e.preventDefault();
    const sameRow = e.key.startsWith("ArrowL") || e.key.startsWith("ArrowR");
    const j = i + d;
    if (j < 0 || j >= n || (sameRow && Math.floor(j / size) !== Math.floor(i / size))) return;
    setAt(j);
    cells.current[j]?.focus();
  };
  const line = result && result !== "draw" ? result.line : [];
  return (
    <section className="nb-card nb-anim-rise nb-break-card">
      <Status
        turn={turn}
        result={result}
        mode={b.mode}
        mark={(p) => <XoMark p={p} />}
        onAgain={again}
        onSetup={() => toSetup(b)}
        tally={tally}
        rule={t("break.goal", { k: t.num(k) })}
        line={line.length ? t("break.winLine", { cells: line.map(where).join(t("a11y.sep")) }) : undefined}
      />
      <Question q={q} board={() => document.querySelector(".nb-break-card")} />
      {/* A grid of rows: the cells keep focus after a move (aria-disabled, not disabled), so a reader never drops
          back to the top of the page. */}
      <div
        ref={boardRef}
        className="nb-xo"
        data-size={size}
        style={{ "--size": size } as React.CSSProperties}
        role="grid"
        aria-label={t("break.board")}
      >
        {Array.from({ length: size }, (_, r) => (
          <div key={r} role="row" className="nb-contents">
            {board.slice(r * size, r * size + size).map((c, col) => {
              const i = r * size + col;
              const off = Boolean(c) || Boolean(result) || computerTurn || asking;
              const won = line.includes(i);
              return (
                <button
                  key={i}
                  ref={(el) => {
                    cells.current[i] = el;
                  }}
                  type="button"
                  role="gridcell"
                  tabIndex={i === at ? 0 : -1}
                  className={`nb-xo-cell nb-tr-press${won ? " win" : ""}`}
                  style={c ? pillVars(SIDE[c]) : undefined}
                  aria-disabled={off || undefined}
                  aria-label={
                    c
                      ? t(c === "x" ? "break.cellOf.you" : "break.cellOf.them", { at: where(i), name: sideName(c) })
                      : t("break.cellOf.empty", { at: where(i) })
                  }
                  onFocus={() => setAt(i)}
                  onKeyDown={(e) => move(e, i)}
                  onClick={() => play(i)}
                >
                  {c ? (
                    <span className={`${won ? "nb-anim-win-beat " : ""}nb-flex`}>
                      <XoMark p={c} drawn />
                    </span>
                  ) : (
                    !off && (
                      // The mark that would go here, faint, while a mouse is over the cell or it has focus.
                      <span className="nb-ghost nb-flex">
                        <XoMark p={turn} />
                      </span>
                    )
                  )}
                </button>
              );
            })}
          </div>
        ))}
        {line.length > 0 && <Strike board={boardRef} line={line} cell={(i) => cells.current[i]} />}
      </div>
      {!result && <StopButton onSetup={() => toSetup(b)} />}
    </section>
  );
}

const Disc = ({ p }: { p: Player }) => <span className="nb-disc" style={pillVars(SIDE[p])} aria-hidden="true" />;

export function ConnectFour({ from, embedded }: { from: string; embedded?: boolean }) {
  const t = useT();
  const b = useBreak("connect4", (cfg) => cfg.boards ?? [`${cfg.rows ?? 6}x${cfg.cols ?? 7}`, "7x8", "8x9"]);
  const label = (v: string) => {
    const [r, c] = v.split("x").map(Number);
    return t("break.size.grid", { c: t.num(c), r: t.num(r) });
  };
  return (
    <Frame embedded={embedded} gameKey="connect4" from={from}>
      {b.started ? (
        <C4Board key={b.size} b={b} from={from} />
      ) : (
        <Setup b={b} rule={t("break.goal", { k: t.num(4) })} sizeLabel={label} />
      )}
    </Frame>
  );
}

/** One board size: a new size starts a fresh board and score. */
function C4Board({ b, from }: { b: Break; from: string }) {
  const t = useT();
  const sound = useSound();
  const [rows, colCount] = b.size.split("x").map(Number);
  const fresh = () => emptyGrid(rows || 6, colCount || 7);
  const [grid, setGrid] = useState<Grid>(fresh);
  const [turn, setTurn] = useState<Player>(() => b.first(0));
  const [last, setLast] = useState(-1);
  const [game, setGame] = useState(0);
  const cols = useRef<(HTMLButtonElement | null)[]>([]);
  const boardRef = useRef<HTMLDivElement>(null);
  const holes = useRef<(HTMLSpanElement | null)[]>([]);
  const result = c4Result(grid);
  const tally = useTally(`${b.mode}:${b.level}`, game, result);
  const computerTurn = b.mode === "computer" && turn === "o" && !result;
  const q = useQuestion({ from, turn, result, game, step: grid, skip: () => setTurn("o") });
  const asking = Boolean(q.word);
  const sideName = (p: Player) => (p === "x" ? t("break.you") : t(`break.side.${b.mode}`));
  /** A hole in words: its column, and its row counted from the bottom (where the discs land). */
  const where = (i: number) =>
    t("break.c4.at", { c: t.num((i % grid.cols) + 1), r: t.num(grid.rows - Math.floor(i / grid.cols)) });
  /** A column for a reader: what is in it from the bottom up, and how much room is left. */
  const columnLabel = (col: number) => {
    const discs: string[] = [];
    for (let row = grid.rows - 1; row >= 0; row--) {
      const c = grid.cells[row * grid.cols + col];
      if (c) discs.push(sideName(c));
    }
    const n = t.num(col + 1);
    if (!discs.length) return t("break.c4.empty", { n });
    const free = grid.rows - discs.length;
    return free
      ? t("break.c4.col", { n, discs: discs.join(t("a11y.sep")), free: t.num(free) })
      : t("break.c4.full", { n, discs: discs.join(t("a11y.sep")) });
  };
  /** Drop a disc and say where it came to rest (not where it was dropped); a soft tap unless it ends the round. */
  const put = (col: number, who: Player) => {
    const i = landing(grid, col) * grid.cols + col;
    const next = drop(grid, col, who);
    if (!c4Result(next)) sound("tap");
    setLast(i);
    setGrid(next);
    setTurn(who === "x" ? "o" : "x");
    announce(t("break.moved", { name: sideName(who), at: where(i) }));
  };
  // The start button is gone once the game shows: the reader goes to the middle column.
  useEffect(() => cols.current[Math.floor((colCount || 7) / 2)]?.focus(), [colCount]);
  const answer = useEffectEvent(() => put(c4Move(grid, "o", b.level), "o"));

  useEffect(() => {
    if (!computerTurn) return;
    const id = setTimeout(answer, THINK_MS);
    return () => clearTimeout(id);
  }, [computerTurn, grid, b.level]);

  const play = (col: number) => {
    if (result || computerTurn || asking || landing(grid, col) < 0) return;
    put(col, turn);
  };
  const again = () => {
    setGrid(fresh());
    setTurn(b.first(game + 1));
    setLast(-1);
    setGame(game + 1);
    requestAnimationFrame(() => cols.current[Math.floor(grid.cols / 2)]?.focus());
  };
  const line = result && result !== "draw" ? result.line : [];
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
        rule={t("break.goal", { k: t.num(4) })}
        line={line.length ? t("break.winLine", { cells: line.map(where).join(t("a11y.sep")) }) : undefined}
      />
      <Question q={q} board={() => document.querySelector(".nb-break-card")} />
      {/* Columns run in the reading direction, so column 1 is where a reader of the page starts. They stay
            focusable when full or between turns (aria-disabled), so a move never drops the reader's place. */}
      <div
        ref={boardRef}
        className="nb-c4"
        style={{ "--cols": grid.cols } as React.CSSProperties}
        role="group"
        aria-label={t("break.board")}
      >
        {Array.from({ length: grid.cols }, (_, col) => (
          <button
            key={col}
            ref={(el) => {
              cols.current[col] = el;
            }}
            type="button"
            className="nb-c4-col nb-tr-press"
            aria-disabled={Boolean(result) || computerTurn || asking || landing(grid, col) < 0 || undefined}
            aria-label={columnLabel(col)}
            onClick={() => play(col)}
          >
            {Array.from({ length: grid.rows }, (_, row) => {
              const i = row * grid.cols + col;
              const c = grid.cells[i];
              const open = !result && !computerTurn && landing(grid, col) === row;
              return (
                <span
                  key={row}
                  ref={(el) => {
                    holes.current[i] = el;
                  }}
                  className={`nb-c4-hole${line.includes(i) ? " win" : ""}`}
                >
                  {c ? (
                    <span
                      className={
                        line.includes(i) ? "nb-anim-win-beat nb-flex" : i === last ? "nb-anim-drop nb-flex" : "nb-flex"
                      }
                      // How far the disc fell: the further, the longer it takes.
                      style={{ "--row": row } as React.CSSProperties}
                    >
                      <Disc p={c} />
                    </span>
                  ) : (
                    open && (
                      // Where a disc dropped in this column would land, faint, while it has the mouse or focus.
                      <span className="nb-ghost nb-flex">
                        <Disc p={turn} />
                      </span>
                    )
                  )}
                </span>
              );
            })}
          </button>
        ))}
        {line.length > 0 && <Strike board={boardRef} line={line} cell={(i) => holes.current[i]} />}
      </div>
      {!result && <StopButton onSetup={() => toSetup(b)} />}
    </section>
  );
}

/**
 * Pairs of the page's own words, face down; find the two of each. Alone (the tries are counted, and the fewest kept),
 * or against the teacher in turns: a pair found plays again, a miss passes the turn.
 */
export function MemoryMatch({ from, embedded }: { from: string; embedded?: boolean }) {
  const t = useT();
  const { words, ready } = useGameWords(from);
  // The sizes offered, no larger than the page's words allow (the smallest stays, however few the words).
  const b = useBreak("memory", (cfg) =>
    (cfg.pairsOptions ?? [cfg.pairs ?? 6, 8, 10]).filter((n, i) => i === 0 || n <= words.length).map(String),
  );
  const modes: Mode[] = ["solo", "teacher"];
  const mb = { ...b, modes };
  // The fewest tries a game of each size took this time.
  const [best, setBest] = useState<Record<string, number>>({});
  const label = (v: string) => t("break.size.pairs", { n: t.num(Number(v)) });
  return (
    <Frame embedded={embedded} gameKey="memory" from={from}>
      {!ready || !words.length ? (
        <NoWords from={from} loading={!ready} />
      ) : mb.started ? (
        <MemoryBoard key={`${mb.size}:${mb.mode}`} b={mb} words={words} best={best} setBest={setBest} />
      ) : (
        <Setup b={mb} rule={t("break.memory.goal")} sizeLabel={label} />
      )}
    </Frame>
  );
}

type GameWord = ReturnType<typeof useGameWords>["words"][number];

function MemoryBoard({
  b,
  words,
  best,
  setBest,
}: {
  b: Break;
  words: GameWord[];
  best: Record<string, number>;
  setBest: React.Dispatch<React.SetStateAction<Record<string, number>>>;
}) {
  const t = useT();
  const sound = useSound();
  const duel = b.mode === "teacher";
  const [round, setRound] = useState(1);
  const chosen = shuffled(words, round).slice(0, Number(b.size) || 6);
  const deck = shuffled(
    chosen.flatMap((w) => [
      { w, k: `${w.id}:a` },
      { w, k: `${w.id}:b` },
    ]),
    round + 1,
  );
  const key = `${round}:${deck.map((d) => d.k).join(",")}`;
  const fresh = () => ({
    key,
    up: [] as string[],
    found: [] as string[],
    /** Who found each pair, by word id (against the teacher). */
    by: {} as Record<string, Player>,
    moves: 0,
    turn: b.first(round - 1) as Player,
  });
  const [run, setRun] = useState(fresh);
  if (run.key !== key) setRun(fresh());
  const r = run.key === key ? run : fresh();
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  // Cards turning back face down: their word stays drawn on the far face until the turn is over, then goes.
  const [leaving, setLeaving] = useState<string[]>([]);

  // The start button is gone once the game shows: the reader goes to the first card.
  useEffect(() => cards.current[0]?.focus(), []);
  // Two cards that don't match shake, then turn back over (and the turn passes, against the teacher).
  useEffect(() => {
    if (r.up.length < 2) return;
    const id = setTimeout(() => {
      setLeaving(r.up);
      setRun((cur) => ({ ...cur, up: [], turn: duel ? (cur.turn === "x" ? "o" : "x") : cur.turn }));
    }, THINK_MS * 2);
    return () => clearTimeout(id);
  }, [r.up, duel]);
  useEffect(() => {
    if (!leaving.length) return;
    const id = setTimeout(() => setLeaving([]), THINK_MS);
    return () => clearTimeout(id);
  }, [leaving]);

  const name = (p: Player) => (p === "x" ? t("break.you") : t("break.side.teacher"));
  const pairsOf = (p: Player) => Object.values(r.by).filter((q) => q === p).length;
  const won = chosen.length > 0 && r.found.length === chosen.length;
  /** How a round against the teacher ended, in words. */
  const duelEnd = (by: Record<string, Player>) => {
    const x = Object.values(by).filter((q) => q === "x").length;
    const o = Object.values(by).filter((q) => q === "o").length;
    return x === o
      ? { text: t("break.memory.tie", { n: t.num(x) }), cue: "draw" as const }
      : x > o
        ? { text: t("break.memory.youMore", { n: t.num(x) }), cue: "win" as const }
        : { text: t("break.memory.theyMore", { name: name("o"), n: t.num(o) }), cue: "again" as const };
  };

  const wordOf = (w: GameWord) => spoken(w.segments);
  const flip = (card: (typeof deck)[number]) => {
    if (r.up.length >= 2 || r.up.includes(card.k) || r.found.includes(card.w.id)) return;
    const up = [...r.up, card.k];
    const pair = up.length === 2 && up[0].split(":")[0] === up[1].split(":")[0];
    // The second card turns back after a moment: a reader hears both words and whether they matched.
    const word = wordOf(card.w);
    const found = r.found.length + (pair ? 1 : 0);
    const by = pair ? { ...r.by, [card.w.id]: r.turn } : r.by;
    const last = pair && found === chosen.length;
    if (last && !duel) setBest((cur) => ({ ...cur, [b.size]: Math.min(cur[b.size] ?? Infinity, r.moves + 1) }));
    // A tap for the first card, a chime for a pair, the round's own sound for the last; a miss stays quiet.
    if (up.length < 2 || pair) sound(up.length < 2 ? "tap" : !last ? "correct" : duel ? duelEnd(by).cue : "win");
    announce(
      up.length < 2
        ? word
        : pair
          ? last
            ? duel
              ? `${word}. ${duelEnd(by).text}`
              : t("break.flip.won", { word, n: t.num(r.moves + 1) })
            : t("break.flip.pair", { word, n: t.num(found), total: t.num(chosen.length) })
          : t("break.flip.miss", { word }) +
            (duel ? ` ${t("break.turnOf", { name: name(r.turn === "x" ? "o" : "x") })}` : ""),
    );
    setRun({
      ...r,
      up: pair ? [] : up,
      found: pair ? [...r.found, card.w.id] : r.found,
      by,
      moves: r.moves + (up.length === 2 ? 1 : 0),
    });
  };
  const again = () => {
    setRound(round + 2);
    requestAnimationFrame(() => cards.current[0]?.focus());
  };
  return (
    <section className="nb-card nb-anim-rise nb-break-card">
      {duel ? (
        <>
          <p className="nb-sr-only">{t("break.versus", { a: name("x"), b: name("o") })}</p>
          {/* The two sides face each other with the pairs each has found; the side to play is lit. */}
          <div className="nb-versus" aria-hidden="true">
            {(["x", "o"] as const).map((p) => (
              <span
                key={p}
                className={`nb-break-side${!won && r.turn === p ? " on" : ""}`}
                style={{ ...pillVars(SIDE[p]), order: p === "x" ? 0 : 2 }}
              >
                {name(p)}
              </span>
            ))}
            <b className="nb-versus-score">
              <span>
                <Num n={pairsOf("x")} />
              </span>
              <span className="nb-muted">:</span>
              <span>
                <Num n={pairsOf("o")} />
              </span>
            </b>
          </div>
          {!won && (
            <p className="nb-m0 nb-center nb-break-text">
              <b>{r.turn === "x" ? t("break.yourTurn") : t("break.turnOf", { name: name("o") })}</b>
            </p>
          )}
        </>
      ) : (
        <div className="nb-versus nb-memory-stats">
          <span className="nb-break-side">
            {t("break.pairs", { n: t.num(r.found.length), total: t.num(chosen.length) })}
          </span>
          <span className="nb-break-side">{t("break.moves", { n: t.num(r.moves) })}</span>
          {best[b.size] !== undefined && (
            <span className="nb-break-side">{t("break.best", { n: t.num(best[b.size]) })}</span>
          )}
        </div>
      )}
      <div className="nb-memory" data-cards={deck.length} role="group" aria-label={t("break.board")}>
        {deck.map((card, i) => {
          const done = r.found.includes(card.w.id);
          const shown = r.up.includes(card.k) || done;
          const missed = r.up.length === 2 && r.up.includes(card.k);
          // The word is only in the page while the card is face up (or still turning back), never before.
          const drawn = shown || leaving.includes(card.k);
          return (
            <button
              key={card.k}
              ref={(el) => {
                cards.current[i] = el;
              }}
              type="button"
              className={`nb-memory-card${shown ? " up" : ""}${done ? " found" : ""}${missed ? " nb-anim-shake" : done ? " nb-anim-bump" : ""}`}
              style={duel && done ? pillVars(SIDE[r.by[card.w.id]]) : undefined}
              aria-label={
                done
                  ? t("break.card.found", { word: wordOf(card.w) })
                  : shown
                    ? t("break.card.up", { word: wordOf(card.w) })
                    : t("break.card.down", { n: t.num(i + 1) })
              }
              aria-disabled={done || undefined}
              onClick={() => flip(card)}
            >
              {/* Two faces back to back: the card turns over to show the far one. */}
              <span className="nb-memory-inner nb-tr-turn-card">
                <span className="nb-memory-face back">
                  <Icon name="star" size={26} tone="lavender" />
                </span>
                <span className="nb-memory-face front">
                  {drawn && (
                    <Pill
                      segments={card.w.segments}
                      script={card.w.script}
                      card={card.w.card}
                      kind={card.w.kind}
                      palette={done ? (duel ? SIDE[r.by[card.w.id]] : "lime") : "yellow"}
                      size={22}
                      // Every card keeps one size: a long verse wraps and shrinks inside it instead of growing it.
                      data-fit-tall=""
                      data-fit-min="0.3"
                    />
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {won ? (
        <div className="nb-break-status">
          {/* Said by announce() with the last pair; here it is only shown. */}
          <p className="nb-m0 nb-center nb-break-text nb-anim-pop">
            {(!duel || duelEnd(r.by).cue === "win") && <Icon name="crown" size={28} />}{" "}
            <b>{duel ? duelEnd(r.by).text : t("break.memoryWin", { n: t.num(r.moves) })}</b>
          </p>
          <div className="nb-row nb-center nb-wrap">
            <button type="button" className="nb-btn nb-btn-ok nb-btn-big" onClick={again}>
              {t("break.again")}
            </button>
            <button type="button" className="nb-btn nb-btn-soft nb-btn-big" onClick={() => toSetup(b)}>
              <Icon name="tools" /> {t("break.settings")}
            </button>
          </div>
        </div>
      ) : (
        <StopButton onSetup={() => toSetup(b)} />
      )}
    </section>
  );
}
