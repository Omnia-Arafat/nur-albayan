"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useT } from "@/components/app/app-data";
import { useSound } from "@/components/app/sound";
import { Icon } from "@/components/book/icon";
import { Pill, pillVars, spoken } from "@/components/book/word";
import { bareLetters, buildSearch, lineBetween, wordAt } from "@/modules/games/wordsearch";

import { type Break, Frame, Setup, StopButton, toSetup, useBreak } from "./break-games";
import { NoWords, shuffled, useGameWords } from "./word-game";

/**
 * Word search: the page's words hidden in a square of letters, across or down. Drag from a word's first letter
 * to its last, or press the first and then the last. A rest between lessons, played alone, so it keeps no score beyond the words found.
 *
 * The letters are a grid: the arrow keys move between them and each says its row and column, so a reader can
 * hunt along a row as a seeing child does.
 */
export function WordSearch({ from, embedded }: { from: string; embedded?: boolean }) {
  const t = useT();
  const { words, ready } = useGameWords(from);
  const b = useBreak("wordsearch", (cfg) => (cfg.sizes ?? [6, 8]).map(String));
  const sb = { ...b, modes: ["solo" as const] };
  const usable = useMemo(() => searchable(words), [words]);
  const label = (v: string) => t("break.size.square", { n: t.num(Number(v)) });
  return (
    <Frame embedded={embedded} gameKey="wordsearch" from={from}>
      {!ready || usable.length < 3 ? (
        <NoWords from={from} loading={!ready} />
      ) : sb.started ? (
        <SearchBoard key={sb.size} b={sb} words={usable} />
      ) : (
        <Setup b={sb} rule={t("ws.rule")} sizeLabel={label} />
      )}
    </Frame>
  );
}

type GameWord = ReturnType<typeof useGameWords>["words"][number];
type Hidden = { w: GameWord; letters: string[] };
const LETTER = /^[\u0621-\u064a]$/;
// The colours the found words take, in turn.
const FOUND = ["lime", "sky", "pink", "yellow", "peach", "lavender", "salmon"];

/** A phrase's words, each with its own coloured runs (a single word comes back as it is, drawn as the book does). */
function split(w: GameWord): GameWord[] {
  const text = w.segments.map((s) => s.text).join("");
  if (!/\s/.test(text.trim())) return [w];
  const pieces: GameWord["segments"][] = [[]];
  for (const s of w.segments)
    s.text.split(/(\s+)/).forEach((part) => {
      if (/^\s+$/.test(part)) pieces.push([]);
      else if (part) pieces[pieces.length - 1].push({ ...s, text: part });
    });
  return pieces
    .filter((p) => p.length)
    .map((segments, k) => ({ ...w, id: `${w.id}:${k}`, segments, card: null, kind: undefined }));
}

/**
 * The page's words, each once, as bare letters: a phrase gives each of its words, and a word cut into pieces
 * (one letter each) gives nothing, as it does not fit a word search.
 */
function searchable(words: GameWord[]): Hidden[] {
  const seen = new Set<string>();
  const out: Hidden[] = [];
  for (const w of words.flatMap(split)) {
    const letters = bareLetters(w.segments.map((s) => s.text).join(""));
    const key = letters.join("");
    if (letters.length < 2 || !letters.every((l) => LETTER.test(l)) || seen.has(key)) continue;
    seen.add(key);
    out.push({ w, letters });
  }
  return out;
}

/** A random series that repeats for one round. */
function seeded(seed: number) {
  let s = seed * 2654435761 || 1;
  return () => {
    s = (s ^ (s << 13)) >>> 0;
    s = (s ^ (s >>> 17)) >>> 0;
    s = (s ^ (s << 5)) >>> 0;
    return s / 4294967296;
  };
}

function SearchBoard({ b, words }: { b: Break; words: Hidden[] }) {
  const t = useT();
  const sound = useSound();
  const n = Number(b.size) || 6;
  const [round, setRound] = useState(1);
  const grid = useMemo(() => {
    const chosen = shuffled(
      words.filter((h) => h.letters.length <= n),
      round,
    ).slice(0, n - 1);
    return {
      search: buildSearch(
        chosen.map((h) => ({ id: h.w.id, letters: h.letters })),
        n,
        seeded(round),
      ),
      byId: new Map(chosen.map((h) => [h.w.id, h.w])),
    };
  }, [words, n, round]);
  const { search, byId } = grid;
  const [found, setFound] = useState<string[]>([]);
  const [pick, setPick] = useState<number | null>(null);
  const [at, setAt] = useState(0);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const boardRef = useRef<HTMLDivElement>(null);
  // A drag across the letters with a finger or the mouse: where it started and the letter it has reached.
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const dragged = useRef(false);
  // The centre of each letter on the board, for the highlighter strokes drawn over the found words.
  const [centres, setCentres] = useState<{ w: number; h: number; at: number[][]; size: number } | null>(null);
  const total = search.words.length;
  const won = total > 0 && found.length === total;

  // The start button is gone once the game shows: the reader goes to the first letter.
  useEffect(() => cells.current[0]?.focus(), []);

  const where = (i: number) => t("break.at", { r: t.num(Math.floor(i / n) + 1), c: t.num((i % n) + 1) });
  const wordText = (id: string) => spoken(byId.get(id)!.segments);
  /** The found word each cell belongs to (the latest, where two cross). */
  const owner = new Map<number, number>();
  found.forEach((id, k) => search.words.find((w) => w.id === id)?.cells.forEach((c) => owner.set(c, k)));

  const press = (i: number) => {
    // The click that ends a drag has already been played.
    if (dragged.current) {
      dragged.current = false;
      return;
    }
    if (won) return;
    if (pick === null) {
      setPick(i);
      sound("tap");
      announce(t("ws.picked", { letter: search.letters[i] }));
      return;
    }
    setPick(null);
    if (pick === i) {
      announce(t("ws.unpicked"));
      return;
    }
    check(pick, i);
  };
  /** A line from one letter to another: a hidden word found, one found before, or nothing. */
  const check = (from: number, to: number) => {
    const line = lineBetween(n, from, to);
    const hit = line && wordAt(search, line);
    if (hit && !found.includes(hit.id)) {
      const now = [...found, hit.id];
      setFound(now);
      const last = now.length === total;
      sound(last ? "win" : "correct");
      announce(
        last
          ? `${wordText(hit.id)}. ${t("ws.won")}`
          : t("ws.found", { word: wordText(hit.id), n: t.num(now.length), total: t.num(total) }),
      );
    } else {
      sound("again");
      announce(hit ? t("ws.already", { word: wordText(hit.id) }) : t("ws.miss"));
    }
  };
  const cellAt = (e: React.PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-i]");
    return el && boardRef.current?.contains(el) ? Number(el.dataset.i) : null;
  };
  const dragStart = (e: React.PointerEvent) => {
    if (won || (e.pointerType === "mouse" && e.button !== 0)) return;
    const i = cellAt(e);
    if (i === null) return;
    // The pointer is held by the board only once it moves on, so a plain tap still clicks its letter.
    setDrag({ from: i, to: i });
  };
  const dragMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const i = cellAt(e);
    // Only a straight line across or down: a slant keeps the last straight line.
    if (i === null || i === drag.to || !lineBetween(n, drag.from, i)) return;
    if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({ ...drag, to: i });
  };
  const dragEnd = () => {
    if (!drag) return;
    setDrag(null);
    // A press without moving is a tap: the click after it picks the letter as before.
    if (drag.from === drag.to) return;
    // The click that may follow this release is not a tap on a letter.
    dragged.current = true;
    setTimeout(() => (dragged.current = false), 0);
    setPick(null);
    check(drag.from, drag.to);
  };
  const dragLine = drag && drag.from !== drag.to ? (lineBetween(n, drag.from, drag.to) ?? []) : [];
  const measure = () => {
    const box = boardRef.current?.getBoundingClientRect();
    if (!box) return;
    let size = 0;
    const at = cells.current.map((el) => {
      const r = el?.getBoundingClientRect();
      if (!r) return [0, 0];
      size = r.width;
      return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top];
    });
    setCentres({ w: box.width, h: box.height, at, size });
  };
  useLayoutEffect(() => {
    measure();
    const el = boardRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
    // The board's letters change with each round.
  }, [n, round]);
  /** A highlighter stroke over a line of letters, end to end. */
  const stroke = (line: number[], key: string, style?: React.CSSProperties, cls = "") => {
    if (!centres || line.length < 2) return null;
    const [a, b2] = [centres.at[line[0]], centres.at[line[line.length - 1]]];
    return (
      <line
        key={key}
        x1={a[0]}
        y1={a[1]}
        x2={b2[0]}
        y2={b2[1]}
        strokeWidth={centres.size * 0.78}
        pathLength={1}
        className={cls}
        style={style}
      />
    );
  };
  const again = () => {
    setRound(round + 1);
    setFound([]);
    setPick(null);
    setAt(0);
    requestAnimationFrame(() => cells.current[0]?.focus());
  };
  /** Arrow keys move between the letters (left and right follow the reading direction). */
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
    const sameRow = e.key === "ArrowLeft" || e.key === "ArrowRight";
    if (j < 0 || j >= n * n || (sameRow && Math.floor(j / n) !== Math.floor(i / n))) return;
    setAt(j);
    cells.current[j]?.focus();
  };
  const cellLabel = (i: number) =>
    [search.letters[i], where(i), owner.has(i) ? t("ws.cell.found") : "", pick === i ? t("ws.cell.picked") : ""]
      .filter(Boolean)
      .join(t("a11y.sep"));

  return (
    <section className="nb-card nb-anim-rise nb-break-card">
      <div className="nb-versus nb-memory-stats">
        <span className="nb-break-side">{t("ws.count", { n: t.num(found.length), total: t.num(total) })}</span>
      </div>
      <p className="nb-m0 nb-center nb-muted">{t("ws.rule")}</p>
      <div
        ref={boardRef}
        className={`nb-ws${drag ? " dragging" : ""}`}
        style={{ "--n": n } as React.CSSProperties}
        role="grid"
        aria-label={t("break.board")}
        onPointerDown={dragStart}
        onPointerMove={dragMove}
        onPointerUp={dragEnd}
        onPointerCancel={() => setDrag(null)}
      >
        {Array.from({ length: n }, (_, r) => (
          <div key={r} role="row" className="nb-contents">
            {Array.from({ length: n }, (_, c) => {
              const i = r * n + c;
              const k = owner.get(i);
              return (
                <button
                  key={i}
                  ref={(el) => {
                    cells.current[i] = el;
                  }}
                  type="button"
                  role="gridcell"
                  tabIndex={i === at ? 0 : -1}
                  data-i={i}
                  className={`nb-ws-cell${k !== undefined ? " on" : ""}${pick === i ? " sel" : ""}${dragLine.includes(i) ? " drag" : ""}`}
                  style={k !== undefined ? pillVars(FOUND[k % FOUND.length]) : undefined}
                  aria-label={cellLabel(i)}
                  aria-disabled={won || undefined}
                  onFocus={() => setAt(i)}
                  onKeyDown={(e) => move(e, i)}
                  onClick={() => press(i)}
                >
                  {search.letters[i]}
                </button>
              );
            })}
          </div>
        ))}
        {/* Highlighter strokes over the found words and the line being dragged; only seen, each letter says it. */}
        {centres && (
          <svg className="nb-ws-marks" viewBox={`0 0 ${centres.w} ${centres.h}`} aria-hidden="true" focusable="false">
            {found.map((id, k) => {
              const placed = search.words.find((w) => w.id === id);
              return placed
                ? stroke(placed.cells, id, pillVars(FOUND[k % FOUND.length]) as React.CSSProperties, "nb-anim-stroke")
                : null;
            })}
            {stroke(dragLine, "drag", undefined, "drag")}
          </svg>
        )}
      </div>
      <h2 className="nb-h3 nb-center nb-m0">{t("ws.words")}</h2>
      <ul className="nb-ws-words" role="list">
        {search.words.map((p) => {
          const w = byId.get(p.id)!;
          const k = found.indexOf(p.id);
          return (
            <li key={p.id} className={k >= 0 ? "found" : undefined}>
              <Pill
                segments={w.segments}
                script={w.script}
                card={w.card}
                kind={w.kind}
                palette={k >= 0 ? FOUND[k % FOUND.length] : "gray"}
                size={22}
              />
              {k >= 0 && <Icon name="check" size={20} />}
              <span className="nb-sr-only">{t(k >= 0 ? "ws.word.found" : "ws.word.open")}</span>
            </li>
          );
        })}
      </ul>
      {won ? (
        <div className="nb-break-status">
          {/* Said by announce() with the last word; here it is only shown. */}
          <p className="nb-m0 nb-center nb-break-text nb-anim-pop">
            <Icon name="crown" size={28} /> <b>{t("ws.won")}</b>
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
