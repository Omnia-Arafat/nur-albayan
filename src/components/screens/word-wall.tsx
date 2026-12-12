"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { announce } from "@/components/app/announce";

import { useApp, useT } from "@/components/app/app-data";
import { useDir, useGradeKeys, GradePair } from "@/components/app/keys";
import { ariaKeys } from "@/modules/keyboard/keys";
import { Celebrate } from "@/components/book/celebrate";
import { Dialog } from "@/components/book/dialog";
import { Icon } from "@/components/book/icon";
import { Meter } from "@/components/book/parts";
import { Pill, pillVars, spoken } from "@/components/book/word";
import type { WallGame } from "@/modules/games/screens";

import { HomeworkDoneNote, useHomework, useHomeworkDone } from "./homework-context";
import {
  GameShell,
  NoWords,
  paletteOf,
  RoundPanel,
  shuffled,
  useGameWords,
  useGradeWord,
  type Word,
} from "./word-game";

/**
 * The word-wall room: one board of the lesson's words, played six ways. Each way only changes how a
 * word is chosen and revealed (open a box, lift a curtain, flip a tile, tap a honeycomb cell, deal a
 * card, spin the wheel); grading, points and the mistake bank are the same for all of them.
 */

type Mark = "done" | "review";
const PALETTES = ["yellow", "sky", "pink", "lime", "peach", "mint", "lavender"];

export function WordWall({ game, from }: { game: WallGame; from: string }) {
  const { catalog } = useApp();
  const t = useT();
  const grade = useGradeWord();
  const { words, ready } = useGameWords(from);
  const meta = catalog.games.find((g) => g.key === game);
  const pal = paletteOf(meta?.fillTokenKey);
  // A homework plays every word of its page; the room plays the game's board size.
  const homework = useHomework();
  const router = useRouter();
  const query = useSearchParams();
  const size = homework
    ? words.length
    : ((meta?.defaultConfig as { boardSize?: number } | undefined)?.boardSize ?? words.length);
  const [round, setRound] = useState(1);
  const board = shuffled(words, round).slice(0, size);
  const key = `${round}:${board.map((w) => w.id).join(",")}`;
  const fresh = () => ({
    key,
    marks: {} as Record<string, Mark>,
    open: null as string | null,
    deck: board.map((w) => w.id),
    turn: 0,
    points: 0,
    tries: 0,
    /** Right reads in a row, for a small cheer now and then (a miss starts it again, with no fuss). */
    streak: 0,
  });
  const [run, setRun] = useState(fresh);
  const [report, setReport] = useState(false);
  // A new board starts a new round (state reset during render, not in an effect).
  if (run.key !== key) setRun(fresh());
  const r = run.key === key ? run : fresh();
  const finished = game === "cards" ? r.deck.length === 0 : board.every((w) => r.marks[w.id]);
  useHomeworkDone(ready && board.length > 0 && finished);

  if (!ready || !words.length)
    return (
      <GameShell gameKey={game} from={from}>
        <NoWords from={from} loading={!ready} />
      </GameShell>
    );

  const byId = new Map(board.map((w) => [w.id, w]));
  const current = r.open ? byId.get(r.open) : undefined;
  const done = board.filter((w) => r.marks[w.id] === "done").length;
  const review = board.filter((w) => r.marks[w.id] === "review").length;

  const textOf = (w: Word) => spoken(w.segments);
  // Words read so far (right or to review), for the bar over the board.
  const read = game === "cards" ? board.length - r.deck.length : board.filter((w) => r.marks[w.id]).length;
  /**
   * Where a reader's focus goes once the grading buttons are gone: back to the board (the same cell if it is
   * still to read, else the next one), the deck or the wheel, or the "play again" button at the end.
   */
  const refocus = (from: string | null) => {
    requestAnimationFrame(() => {
      const root = document.querySelector<HTMLElement>(".nb-wall-room");
      if (!root) return;
      const again = root.querySelector<HTMLElement>("[data-wall-again]");
      if (again) return again.focus();
      if (game === "cards" || game === "wheel") return root.querySelector<HTMLElement>("[data-wall-go]")?.focus();
      const cells = [...root.querySelectorAll<HTMLButtonElement>(".nb-wall-cell")];
      const k = Math.max(
        0,
        cells.findIndex((c) => c.dataset.id === from),
      );
      const next = [...cells.slice(k), ...cells.slice(0, k)].find((c) => !c.disabled);
      next?.focus();
    });
  };
  const open = (id: string) => {
    if (r.open || r.marks[id] === "done") return;
    setRun({ ...r, open: id });
    const w = byId.get(id);
    // On a board the focus stays on the cell, which now carries the word; the deck and the wheel hand it
    // to the word itself (Reveal), since the button that opened it is disabled until the word is graded.
    if (w && game !== "cards" && game !== "wheel") announce(textOf(w));
  };
  const judge = (result: "correct" | "wrong") => {
    if (!current) return;
    const points = grade(current, result);
    const kept = game === "cards" ? r.deck.filter((id) => id !== current.id) : r.deck;
    const marks = { ...r.marks, [current.id]: result === "correct" ? ("done" as const) : ("review" as const) };
    // In the deck a missed card goes back under the others.
    const deck = game === "cards" && result === "wrong" ? [...kept, current.id] : kept;
    const streak = result === "correct" ? r.streak + 1 : 0;
    const left = game === "cards" ? deck.length : board.filter((w) => !marks[w.id]).length;
    // How the word was read and how many are left, said aloud (the cell or deck keeps focus); a run of right
    // reads gets a word of cheer at 3, 5 and every 5 after.
    const cheer = streak >= 3 && (streak === 3 || streak % 5 === 0);
    announce(
      [
        t(result === "correct" ? "games.saidRight" : "games.saidWrong", { word: textOf(current), n: t.num(left) }),
        cheer && t("games.streak", { n: t.num(streak) }),
      ]
        .filter(Boolean)
        .join(" "),
    );
    setRun({ ...r, open: null, marks, deck, points: r.points + points, tries: r.tries + 1, streak });
    refocus(current.id);
  };

  const cell = (w: Word, k: number) => {
    const mark = r.marks[w.id];
    const isOpen = r.open === w.id;
    const shown = game === "honeycomb" || isOpen || mark === "done";
    // What a reader hears on each cell: its number while hidden, else its word, and how it was read.
    const name = shown ? textOf(w) : t("games.cellLabel", { n: t.num(k + 1) });
    const label =
      mark === "done" ? t("games.cellDone", { name }) : mark === "review" ? t("games.cellReview", { name }) : name;
    return (
      <button
        key={w.id}
        type="button"
        data-id={w.id}
        className={`nb-wall-cell nb-tr-press${isOpen ? " open" : ""}${mark ? ` ${mark}` : ""}`}
        style={pillVars(PALETTES[k % PALETTES.length])}
        disabled={mark === "done" || (r.open !== null && !isOpen)}
        aria-label={label}
        aria-pressed={isOpen || undefined}
        onClick={() => open(w.id)}
      >
        {shown ? (
          <span className={game === "tiles" && isOpen ? "nb-anim-flip nb-flex" : "nb-flex"}>
            <Pill
              segments={w.segments}
              script={w.script}
              card={w.card}
              kind={w.kind}
              palette={mark === "done" ? "lime" : "yellow"}
              // A whole verse in a honeycomb cell is set smaller, so it stays inside the cell's six sides.
              size={game === "honeycomb" && textOf(w).length > 16 ? 18 : 24}
              // Boxes keep one height on the board: a long verse shrinks to fit its box instead of stretching the row.
              {...(game === "boxes" || game === "curtain" ? { "data-fit-tall": "", "data-fit-min": "0.3" } : {})}
            />
          </span>
        ) : (
          <>
            <b className="nb-wall-no">{t.num(k + 1)}</b>
            {(game === "boxes" || game === "curtain") && (
              <span className="nb-wall-open" aria-hidden="true">
                {t("games.openBox")}
              </span>
            )}
          </>
        )}
        {!shown && (game === "boxes" || game === "curtain") && <span className="nb-wall-cover" aria-hidden="true" />}
        {isOpen && (game === "boxes" || game === "curtain") && (
          <span className="nb-wall-cover nb-anim-lift" aria-hidden="true" />
        )}
        {mark && (
          <span className="nb-wall-mark" aria-hidden="true">
            <Icon name={mark === "done" ? "check" : "review"} size={18} tone={mark === "done" ? "lime" : "peach"} />
          </span>
        )}
      </button>
    );
  };

  return (
    <GameShell
      gameKey={game}
      from={from}
      onNewRound={() => {
        setReport(false);
        setRound(round + 1);
      }}
    >
      <div className="nb-cols nb-wall-room">
        <section className="nb-card nb-col-main nb-anim-rise">
          <p className="nb-muted nb-center nb-m0">{t(`games.howTo.${game}`)}</p>
          <div className="nb-wall-progress">
            <Meter
              value={board.length ? read / board.length : 0}
              palette={pal}
              label={t("games.progress", { n: t.num(read), total: t.num(board.length) })}
            />
            <span className="nb-wall-progress-text" aria-hidden="true">
              {t("games.progress", { n: t.num(read), total: t.num(board.length) })}
            </span>
            {r.streak >= 3 && (
              <span className="nb-wall-streak nb-anim-pop" aria-hidden="true">
                <Icon name="star" size={18} tone="yellow" /> {t("games.streak", { n: t.num(r.streak) })}
              </span>
            )}
          </div>
          {game === "cards" ? (
            <Deck
              left={r.deck.length}
              palette={pal}
              canDeal={!r.open && r.deck.length > 0}
              onDeal={() => open(r.deck[0])}
            />
          ) : game === "wheel" ? (
            <Wheel
              board={board}
              marks={r.marks}
              busy={r.open !== null}
              palette={pal}
              turn={r.turn}
              onLand={(id, turn) => setRun({ ...r, open: id, turn })}
            />
          ) : (
            <div className={`nb-wall nb-wall-${game}`}>{board.map(cell)}</div>
          )}
          {current && (game === "boxes" || game === "curtain") && (
            <Dialog
              title={t("games.cellOpened", { n: t.num(board.indexOf(current) + 1) })}
              icon={meta?.iconKey}
              tone={pal}
              onClose={() => {
                setRun({ ...r, open: null });
              }}
            >
              <Reveal word={current} label={textOf(current)} flip={false} focus={false} inDialog onGrade={judge} />
            </Dialog>
          )}
          {current && game !== "boxes" && game !== "curtain" && (
            <Reveal
              word={current}
              label={textOf(current)}
              flip={game === "wheel"}
              dealt={game === "cards"}
              focus={game === "cards" || game === "wheel"}
              onGrade={judge}
            />
          )}
          {finished && !current && (
            <div className="nb-band nb-center nb-anim-pop" style={pillVars("lime")}>
              <Celebrate burst={round} />
              <Icon name="crown" size={40} />
              <b>{t("games.finished", { n: t.num(done), total: t.num(board.length) })}</b>
              <HomeworkDoneNote finished />
              <button
                type="button"
                data-wall-again=""
                className="nb-btn nb-btn-ok nb-btn-big"
                onClick={() => {
                  setRound(round + 1);
                  refocus(null);
                }}
              >
                {t("ladder.again")}
              </button>
              {/* The words read wrong this round are in the mistake bank: one press plays just those. */}
              {review > 0 && !homework && /^\d+$/.test(from) && (
                <button
                  type="button"
                  className="nb-btn nb-btn-soft nb-btn-big"
                  onClick={() => {
                    const q = new URLSearchParams(query.toString());
                    q.set("from", from);
                    q.set("missed", "1");
                    router.replace(t.href(`/games/${game}?${q.toString()}`), { scroll: false });
                    setRound(round + 1);
                    refocus(null);
                  }}
                >
                  <Icon name="flag" size={22} tone="salmon" /> {t("games.playMissed", { n: t.num(review) })}
                </button>
              )}
            </div>
          )}
          <div className="nb-wall-foot">
            <button type="button" className="nb-btn nb-btn-soft" onClick={() => setReport(true)}>
              <Icon name="trophy" size={22} /> {t("games.report")}
            </button>
          </div>
        </section>
        <aside className="nb-col-side">
          <RoundPanel
            done={done}
            total={board.length}
            points={r.points}
            tries={r.tries}
            palette={pal}
            extra={
              review > 0 && (
                <div className="nb-spread">
                  <span className="nb-muted">{t("games.toReview")}</span>
                  <b>{t.num(review)}</b>
                </div>
              )
            }
          />
        </aside>
      </div>
      {report && (
        <Dialog
          title={t("games.report")}
          icon="trophy"
          onClose={() => setReport(false)}
          actions={
            <>
              <button
                type="button"
                className="nb-btn nb-btn-ok"
                onClick={() => {
                  setReport(false);
                  setRound(round + 1);
                }}
              >
                <Icon name="review" size={22} colours={{ fill: "color.surface", line: "color.surface" }} />{" "}
                {t("ladder.again")}
              </button>
              <button type="button" className="nb-btn nb-btn-quiet" onClick={() => setReport(false)}>
                {t("games.reportClose")}
              </button>
            </>
          }
        >
          <div className="nb-report-stats">
            <div className="nb-stat-box" style={pillVars("lime")}>
              <Icon name="check" size={28} tone="lime" />
              <b>{t("ladder.of", { n: done, total: board.length })}</b>
              <span>{t("games.reportRight")}</span>
            </div>
            <div className="nb-stat-box" style={pillVars("peach")}>
              <Icon name="review" size={28} tone="peach" />
              <b>{t.num(review)}</b>
              <span>{t("games.toReview")}</span>
            </div>
            <div className="nb-stat-box" style={pillVars("yellow")}>
              <Icon name="star" size={28} />
              <b>{t.num(r.points)}</b>
              <span>{t("ladder.points")}</span>
            </div>
          </div>
          {review > 0 ? (
            <div className="nb-report-words">
              {board
                .filter((w) => r.marks[w.id] === "review")
                .map((w) => (
                  <Pill
                    key={w.id}
                    segments={w.segments}
                    script={w.script}
                    card={w.card}
                    kind={w.kind}
                    palette="pink"
                    size={22}
                  />
                ))}
            </div>
          ) : (
            <p className="nb-muted nb-m0">{t(r.tries ? "games.reportClean" : "games.reportEmpty")}</p>
          )}
        </Dialog>
      )}
    </GameShell>
  );
}

/** The chosen word, large, with the two grading buttons. */
function Reveal({
  word,
  label,
  flip,
  dealt,
  focus,
  inDialog,
  onGrade,
}: {
  word: Word;
  /** The word as text, the group's name: read when focus lands on it. */
  label: string;
  flip: boolean;
  /** Dealt off the deck: the card slides down from the pile, turning over as it comes. */
  dealt?: boolean;
  /** Take the focus when shown (the deck and the wheel, whose own button is disabled meanwhile). */
  focus: boolean;
  /** Inside a window over the board: the window moves focus and nothing needs scrolling into sight. */
  inDialog?: boolean;
  onGrade: (r: "correct" | "wrong") => void;
}) {
  const t = useT();
  const dir = useDir();
  useGradeKeys(
    () => onGrade("correct"),
    () => onGrade("wrong"),
    inDialog,
  );
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (inDialog) return;
    if (focus) box.current?.focus();
    // On a phone the word opens under a tall board: brought into sight, with its two buttons, wherever focus is.
    else {
      // Once now and again when its opening animation ends (a scaled box measures short).
      const el = box.current;
      const show = () => el?.scrollIntoView({ block: "nearest" });
      show();
      el?.addEventListener("animationend", show, { once: true });
      return () => el?.removeEventListener("animationend", show);
    }
  }, [focus, inDialog, word.id]);
  return (
    <div
      ref={box}
      tabIndex={-1}
      role="group"
      aria-label={label}
      className={`nb-wall-reveal${inDialog ? " nb-wall-reveal-dialog" : dealt ? " nb-anim-deal" : flip ? " nb-anim-flip" : " nb-anim-pop"}`}
    >
      <Pill
        segments={word.segments}
        script={word.script}
        card={word.card}
        kind={word.kind}
        palette="yellow"
        size={40}
      />
      <div className="nb-row nb-row-btns nb-center">
        <GradePair
          right={
            <button
              type="button"
              className="nb-btn nb-btn-ok nb-btn-big"
              aria-keyshortcuts={ariaKeys("grade.right", dir)}
              onClick={() => onGrade("correct")}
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
              onClick={() => onGrade("wrong")}
            >
              {t("lesson.again")}
            </button>
          }
        />
      </div>
    </div>
  );
}

/** A face-down pile; dealing turns over its top card. */
function Deck({
  left,
  palette,
  canDeal,
  onDeal,
}: {
  left: number;
  palette: string;
  canDeal: boolean;
  onDeal: () => void;
}) {
  const t = useT();
  return (
    <div className="nb-deck" style={pillVars(palette)}>
      <div className="nb-deck-pile" aria-hidden="true">
        {Array.from({ length: Math.min(left, 4) }, (_, i) => (
          <span key={i} style={{ "--i": i } as React.CSSProperties} />
        ))}
      </div>
      <span className="nb-muted">{t("games.cardsLeft", { n: t.num(left) })}</span>
      <button type="button" data-wall-go="" className="nb-btn nb-btn-soft" disabled={!canDeal} onClick={onDeal}>
        <Icon name="cards" size={22} tone={palette} /> {t("games.deal")}
      </button>
    </div>
  );
}

/** Wheel of numbered slices, one per word; it always stops on a word not yet read right. */
function Wheel({
  board,
  marks,
  busy,
  palette,
  turn,
  onLand,
}: {
  board: Word[];
  marks: Record<string, Mark>;
  busy: boolean;
  palette: string;
  turn: number;
  onLand: (id: string, turn: number) => void;
}) {
  const t = useT();
  const [spin, setSpin] = useState<{ angle: number; target: string } | null>(null);
  const wheel = useRef<SVGSVGElement>(null);
  const pointer = useRef<HTMLSpanElement>(null);
  const n = board.length;
  const slice = 360 / n;
  const angle = spin?.angle ?? turn;
  const left = board.map((w, i) => ({ w, i })).filter(({ w }) => marks[w.id] !== "done");
  const go = () => {
    if (spin || busy || !left.length) return;
    // A different slice each spin, seeded by where the wheel stopped last (no randomness in render).
    const pick = left[Math.floor(Math.abs(Math.sin(turn * 12.9898 + left.length * 78.233)) * 1e4) % left.length];
    // Clockwise turns, then stop with the chosen slice's middle under the pointer at the top.
    const stop = 360 - (pick.i + 0.5) * slice;
    const next = turn - (turn % 360) + 360 * 5 + stop;
    // With less motion the turn is instant and no transitionend comes, so land straight away.
    const still = wheel.current && parseFloat(getComputedStyle(wheel.current).transitionDuration) === 0;
    if (still) onLand(pick.w.id, next);
    else {
      setSpin({ angle: next, target: pick.w.id });
      // The wheel turns for a few seconds; a reader is told it is turning, then focus lands on the word.
      announce(t("games.spinning"));
    }
  };
  // While the wheel turns, the pointer is knocked back each time a slice's edge goes under it, faster at first
  // and slower as the wheel slows (motion "tick"). Nothing to do when the turn is instant (less motion).
  useEffect(() => {
    const el = wheel.current;
    const tip = pointer.current;
    if (!spin || !el || !tip) return;
    let frame = 0;
    let was = -1;
    const look = () => {
      const m = getComputedStyle(el).transform.match(/matrix\(([^,]+),\s*([^,]+)/);
      if (m) {
        const deg = ((((Math.atan2(Number(m[2]), Number(m[1])) * 180) / Math.PI) % 360) + 360) % 360;
        const under = Math.floor(((360 - deg) % 360) / slice);
        if (was >= 0 && under !== was) {
          tip.classList.remove("nb-anim-tick");
          void tip.offsetWidth;
          tip.classList.add("nb-anim-tick");
        }
        was = under;
      }
      frame = requestAnimationFrame(look);
    };
    frame = requestAnimationFrame(look);
    return () => cancelAnimationFrame(frame);
  }, [spin, slice]);
  const r = 100;
  // A number on the lower half of the wheel turns half round, so it never reads upside down at rest.
  const upright = (deg: number) => (deg > 90 && deg < 270 ? deg + 180 : deg);
  const point = (deg: number, rad = r) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(r + rad * Math.cos(a)).toFixed(2)} ${(r + rad * Math.sin(a)).toFixed(2)}`;
  };
  return (
    <div className="nb-wheel-box" style={pillVars(palette)}>
      <span ref={pointer} className="nb-wheel-pointer" aria-hidden="true" />
      <svg
        ref={wheel}
        viewBox="0 0 200 200"
        className="nb-wheel nb-tr-spin"
        style={{ transform: `rotate(${angle}deg)` }}
        onTransitionEnd={() => {
          if (!spin) return;
          onLand(spin.target, spin.angle);
          setSpin(null);
        }}
        role="img"
        aria-label={t("games.wheelLabel", { n: t.num(left.length) })}
      >
        {board.map((w, i) => {
          const p = PALETTES[i % PALETTES.length];
          const isDone = marks[w.id] === "done";
          return (
            <g key={w.id} className={isDone ? "nb-wheel-done" : undefined}>
              <path
                d={
                  n === 1
                    ? `M ${r} 0 A ${r} ${r} 0 1 1 ${r - 0.01} 0 Z`
                    : `M ${r} ${r} L ${point(i * slice)} A ${r} ${r} 0 ${slice > 180 ? 1 : 0} 1 ${point((i + 1) * slice)} Z`
                }
                style={{
                  fill: `var(--nb-color-pill-${isDone ? "gray" : p}-fill)`,
                  stroke: `var(--nb-color-pill-${isDone ? "gray" : p}-line)`,
                }}
                strokeWidth="1.5"
              />
              <text
                transform={`translate(${point((i + 0.5) * slice, r * 0.68)}) rotate(${upright((i + 0.5) * slice)})`}
                className="nb-wheel-no"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {isDone ? "" : t.num(i + 1)}
              </text>
            </g>
          );
        })}
        <circle cx={r} cy={r} r="16" className="nb-wheel-hub" />
      </svg>
      <button
        type="button"
        data-wall-go=""
        className="nb-btn nb-btn-ok nb-btn-big"
        disabled={busy || spin !== null || !left.length}
        onClick={go}
      >
        <Icon name="wheel" size={24} colours={{ fill: "color.surface", line: "color.surface" }} /> {t("games.spin")}
      </button>
    </div>
  );
}
