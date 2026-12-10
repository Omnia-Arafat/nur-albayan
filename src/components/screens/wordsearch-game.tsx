"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useT } from "@/components/app/app-data";
import { useSound } from "@/components/app/sound";
import { Icon } from "@/components/book/icon";
import { Pill, pillVars, spoken } from "@/components/book/word";
import { bareLetters, buildSearch, lineBetween, wordAt } from "@/modules/games/wordsearch";

import { type Break, Frame, Setup, StopButton, toSetup, useBreak } from "./break-games";
import { NoWords, shuffled, useGameWords } from "./word-game";

/**
 * Word search: the page's words hidden in a square of letters, across or down. Press a word's first letter, then
 * its last. A rest between lessons, played alone, so it keeps no score beyond the words found.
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
    const line = lineBetween(n, pick, i);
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
      <div className="nb-ws" style={{ "--n": n } as React.CSSProperties} role="grid" aria-label={t("break.board")}>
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
                  className={`nb-ws-cell${k !== undefined ? " on" : ""}${pick === i ? " sel" : ""}`}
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
