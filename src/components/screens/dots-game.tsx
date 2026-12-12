"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useT } from "@/components/app/app-data";
import { useSound } from "@/components/app/sound";
import { pillVars } from "@/components/book/word";
import type { Player } from "@/modules/games/boards";
import { boxCount, boxesBy, type Dots, dotsMove, dotsResult, drawLine, emptyDots, sidesOf } from "@/modules/games/dots";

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

/**
 * Dots and Boxes, as children draw it on paper: join two dots each turn; whoever closes a box owns it and goes
 * again. Against the computer (easy or smart) or the teacher, on 3x3, 4x4 or 5x5 boxes.
 *
 * With a mouse or a finger the lines are pressed directly. With the keyboard or a screen reader the boxes are the
 * grid (arrow keys move between them, each tells how many of its sides are drawn), and Enter on a box offers its
 * free sides as buttons. The lines themselves are left out of the reading order, so each choice is heard once.
 */
export function DotsAndBoxes({ from, embedded }: { from: string; embedded?: boolean }) {
  const t = useT();
  const b = useBreak("dots", (cfg) => (cfg.sizes ?? [3, 4, 5]).map(String));
  const label = (v: string) => t("break.size.square", { n: t.num(Number(v)) });
  return (
    <Frame embedded={embedded} gameKey="dots" from={from}>
      {b.started ? (
        <DotsBoard key={b.size} b={b} from={from} />
      ) : (
        <Setup b={b} rule={t("dots.rule")} sizeLabel={label} />
      )}
    </Frame>
  );
}

const SIDE_NAMES = ["top", "bottom", "start", "end"] as const;
const Dot = ({ p }: { p: Player }) => <span className="nb-disc" style={pillVars(SIDE[p])} aria-hidden="true" />;

function DotsBoard({ b, from }: { b: Break; from: string }) {
  const t = useT();
  const sound = useSound();
  const n = Number(b.size) || 3;
  const [g, setG] = useState<Dots>(() => emptyDots(n, n));
  const [turn, setTurn] = useState<Player>(() => b.first(0));
  const [game, setGame] = useState(0);
  const [last, setLast] = useState("");
  // The box that takes Tab, and the one whose sides are offered (keyboard and reader).
  const [at, setAt] = useState(0);
  const [picking, setPicking] = useState<number | null>(null);
  const boxes = useRef<(HTMLButtonElement | null)[]>([]);
  const sidesRef = useRef<HTMLDivElement | null>(null);
  const result = dotsResult(g);
  const tally = useTally(`${b.mode}:${b.level}`, game, result);
  const computerTurn = b.mode === "computer" && turn === "o" && !result;
  const q = useQuestion({ from, turn, result, game, step: g, skip: () => setTurn("o") });
  const asking = Boolean(q.word);
  const sideName = (p: Player) => (p === "x" ? t("break.you") : t(`break.side.${b.mode}`));
  const where = (i: number) => t("break.at", { r: t.num(Math.floor(i / n) + 1), c: t.num((i % n) + 1) });

  /** Draw a line for `who`: closing a box keeps the turn; the reader hears the line and what it did. */
  const draw = (line: string, who: Player) => {
    const { g: next, closed } = drawLine(g, line, who);
    if (next === g) return;
    const ended = dotsResult(next);
    if (!ended) sound(closed ? "correct" : "tap");
    setG(next);
    setLast(line);
    if (!closed) setTurn(who === "x" ? "o" : "x");
    const [r, c] = boxesBy(next, line)[0];
    const side = t(`dots.side.${SIDE_NAMES[sidesOf(r, c).indexOf(line)]}`);
    announce(
      [
        t("break.moved", { name: sideName(who), at: [side, where(r * n + c)].join(t("a11y.sep")) }),
        closed && !ended ? (who === "x" ? t("dots.again.you") : t("dots.again", { name: sideName(who) })) : "",
      ]
        .filter(Boolean)
        .join(". "),
    );
  };
  const answer = useEffectEvent(() => draw(dotsMove(g, b.level), "o"));
  useEffect(() => {
    if (!computerTurn) return;
    const id = setTimeout(answer, THINK_MS);
    return () => clearTimeout(id);
  }, [computerTurn, g, b.level]);
  // The start button is gone once the game shows: the reader goes to the first box.
  useEffect(() => boxes.current[0]?.focus(), []);
  useEffect(() => {
    if (picking !== null) sidesRef.current?.querySelector<HTMLElement>("button")?.focus();
  }, [picking]);

  const play = (line: string) => {
    if (result || computerTurn || g.lines[line]) return;
    draw(line, turn);
  };
  const pickSide = (line: string) => {
    const box = picking ?? at;
    play(line);
    setPicking(null);
    requestAnimationFrame(() => boxes.current[box]?.focus());
  };
  const again = () => {
    setG(emptyDots(n, n));
    setTurn(b.first(game + 1));
    setGame(game + 1);
    setLast("");
    setPicking(null);
    setAt(0);
    requestAnimationFrame(() => boxes.current[0]?.focus());
  };
  /** Arrow keys move between the boxes (left and right follow the reading direction); Enter offers the sides. */
  const move = (e: React.KeyboardEvent, i: number) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const step: Record<string, number> = {
      ArrowUp: -n,
      ArrowDown: n,
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
    };
    const d = step[e.key];
    if (d === undefined) return;
    e.preventDefault();
    const j = i + d;
    const sameRow = e.key.startsWith("ArrowL") || e.key.startsWith("ArrowR");
    if (j < 0 || j >= n * n || (sameRow && Math.floor(j / n) !== Math.floor(i / n))) return;
    setAt(j);
    boxes.current[j]?.focus();
  };

  const boxLabel = (i: number) => {
    const r = Math.floor(i / n);
    const c = i % n;
    const owner = g.boxes[`${r}:${c}`];
    if (owner) return t("dots.box.owned", { at: where(i), name: sideName(owner) });
    const done = sidesOf(r, c).filter((l) => g.lines[l]).length;
    return t("dots.box.open", { at: where(i), n: t.num(done), all: t.num(4) });
  };
  const off = Boolean(result) || computerTurn || asking;
  // Grid tracks: a thin one for each row and column of dots, a wide one for each row and column of boxes.
  const cell = (row: number, col: number) => ({ gridRow: row + 1, gridColumn: col + 1 });
  const items: React.ReactNode[] = [];
  for (let r = 0; r <= n; r++)
    for (let c = 0; c <= n; c++) {
      items.push(<span key={`d${r}:${c}`} className="nb-dots-dot" style={cell(2 * r, 2 * c)} aria-hidden="true" />);
      for (const [line, row, col, cls] of [
        [`h:${r}:${c}`, 2 * r, 2 * c + 1, "h"],
        [`v:${r}:${c}`, 2 * r + 1, 2 * c, "v"],
      ] as const) {
        if ((cls === "h" && c === n) || (cls === "v" && r === n)) continue;
        const who = g.lines[line];
        items.push(
          <button
            key={line}
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className={`nb-dots-line ${cls}${who ? " on" : ""}${line === last ? " last" : ""}`}
            style={{ ...cell(row, col), ...(who ? pillVars(SIDE[who]) : {}) }}
            disabled={Boolean(who) || off}
            onClick={() => play(line)}
          />,
        );
      }
    }
  return (
    <section className="nb-card nb-anim-rise nb-break-card">
      <Status
        turn={turn}
        result={result}
        mode={b.mode}
        mark={(p) => <Dot p={p} />}
        onAgain={again}
        onSetup={() => toSetup(b)}
        tally={tally}
        score={[boxCount(g, "x"), boxCount(g, "o")]}
        rule={t("dots.rule")}
      />
      <Question q={q} board={() => document.querySelector(".nb-break-card")} />
      <div
        className="nb-dots-board"
        // The side to play lends its colour to the free sides, so the one under the mouse shows whose it would be.
        style={{ "--n": n, ...(off ? {} : pillVars(SIDE[turn])) } as React.CSSProperties}
        role="grid"
        aria-label={t("break.board")}
      >
        {items}
        {Array.from({ length: n }, (_, r) => (
          <div key={`row${r}`} role="row" className="nb-contents">
            {Array.from({ length: n }, (_, c) => {
              const i = r * n + c;
              const owner = g.boxes[`${r}:${c}`];
              return (
                <button
                  key={i}
                  ref={(el) => {
                    boxes.current[i] = el;
                  }}
                  type="button"
                  role="gridcell"
                  tabIndex={i === at ? 0 : -1}
                  className={`nb-dots-box${owner ? " on nb-anim-bump" : ""}${picking === i ? " sel" : ""}`}
                  style={{ ...cell(2 * r + 1, 2 * c + 1), ...(owner ? pillVars(SIDE[owner]) : {}) }}
                  aria-label={boxLabel(i)}
                  aria-disabled={Boolean(owner) || off || undefined}
                  aria-expanded={owner ? undefined : picking === i}
                  onFocus={() => setAt(i)}
                  onKeyDown={(e) => move(e, i)}
                  onClick={() => !owner && !off && setPicking(picking === i ? null : i)}
                >
                  {owner && <Dot p={owner} />}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {picking !== null && !off && (
        <div
          ref={sidesRef}
          className="nb-row nb-center nb-wrap"
          role="group"
          aria-label={t("dots.pick", { at: where(picking) })}
        >
          {sidesOf(Math.floor(picking / n), picking % n).map((line, k) =>
            g.lines[line] ? null : (
              <button key={line} type="button" className="nb-btn nb-btn-soft" onClick={() => pickSide(line)}>
                {t(`dots.side.${SIDE_NAMES[k]}`)}
              </button>
            ),
          )}
          <button
            type="button"
            className="nb-btn nb-btn-quiet"
            onClick={() => {
              const box = picking;
              setPicking(null);
              requestAnimationFrame(() => boxes.current[box]?.focus());
            }}
          >
            {t("dots.cancel")}
          </button>
        </div>
      )}
      {!result && <StopButton onSetup={() => toSetup(b)} />}
    </section>
  );
}
