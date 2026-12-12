"use client";

import { useEffect, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { useSound } from "@/components/app/sound";
import { Celebrate } from "@/components/book/celebrate";
import { Icon } from "@/components/book/icon";
import { Num } from "@/components/book/parts";
import { Pill, pillVars, spoken } from "@/components/book/word";
import type { Player } from "@/modules/games/boards";
import {
  itemName,
  pictureSrc,
  surprise,
  THEME_GROUPS,
  THEME_KEYS,
  THEMES,
  type ThemeItem,
  WORDS_THEME,
} from "@/modules/games/memory-themes";

import { type Break, Frame, type Mode, Setup, SIDE, StopButton, THINK_MS, toSetup, useBreak } from "./break-games";
import { NoWords, shuffled, useGameWords } from "./word-game";

/**
 * Pairs face down; find the two of each. The cards show a picture theme (fruits, vehicles, sea animals...) or the
 * page's own words, chosen on the start screen or by "Surprise me". Alone (the tries are counted, and the fewest
 * kept), or against the teacher in turns: a pair found plays again, a miss passes the turn.
 */
export function MemoryMatch({ from, embedded }: { from: string; embedded?: boolean }) {
  const t = useT();
  const { words, ready } = useGameWords(from);
  const [theme, setTheme] = useState<string>(WORDS_THEME);
  // A page with no words to play (an intro page, the empty bank) opens on a picture theme.
  const pictures = theme !== WORDS_THEME || (ready && !words.length);
  const shown = pictures && theme === WORDS_THEME ? THEME_KEYS[0] : theme;
  const most = shown === WORDS_THEME ? words.length : (THEMES[shown]?.items.length ?? 0);
  // The sizes offered, no larger than the theme's pictures or the page's words allow (the smallest always stays).
  const b = useBreak("memory", (cfg) =>
    (cfg.pairsOptions ?? [cfg.pairs ?? 6, 8, 10]).filter((n, i) => i === 0 || n <= most).map(String),
  );
  const modes: Mode[] = ["solo", "teacher"];
  const mb = { ...b, modes };
  // The fewest tries a game of each theme and size took this time.
  const [best, setBest] = useState<Record<string, number>>({});
  const label = (v: string) => t("break.size.pairs", { n: t.num(Number(v)) });
  const waiting = shown === WORDS_THEME && (!ready || !words.length);
  return (
    <Frame embedded={embedded} gameKey="memory" from={from}>
      {waiting && ready ? (
        <NoWords from={from} />
      ) : mb.started && !waiting ? (
        <MemoryBoard
          key={`${shown}:${mb.size}:${mb.mode}`}
          b={mb}
          theme={shown}
          words={words}
          best={best}
          setBest={setBest}
        />
      ) : (
        <>
          <ThemePicker theme={shown} onTheme={setTheme} hasWords={words.length > 0} />
          <Setup b={mb} rule={t("break.memory.goal")} sizeLabel={label} />
        </>
      )}
    </Frame>
  );
}

/** A drawn shape (circle, star, crescent...) in its own colour, for the shapes theme. */
const SHAPES: Record<string, { d: string; pal: string }> = {
  circle: { d: "M16 4a12 12 0 1 0 0 24a12 12 0 1 0 0-24z", pal: "pink" },
  square: { d: "M5 5h22v22H5z", pal: "sky" },
  triangle: { d: "M16 4l13 23H3z", pal: "lime" },
  star: { d: "M16 3l3.9 8.3 9.1 1.1-6.7 6.2 1.8 9L16 23.1 7.9 27.6l1.8-9L3 12.4l9.1-1.1z", pal: "yellow" },
  heart: { d: "M16 28S3 20.3 3 11.6A6.6 6.6 0 0 1 16 8.4a6.6 6.6 0 0 1 13 3.2C29 20.3 16 28 16 28z", pal: "salmon" },
  diamond: { d: "M16 3l12 13-12 13L4 16z", pal: "lavender" },
  hexagon: { d: "M9 4h14l7 12-7 12H9L2 16z", pal: "mint" },
  oval: { d: "M16 7c7.7 0 13 4 13 9s-5.3 9-13 9S3 21 3 16s5.3-9 13-9z", pal: "peach" },
  rectangle: { d: "M3 9h26v14H3z", pal: "rose" },
  crescent: { d: "M20 4a12 12 0 1 0 8 20.5A10 10 0 0 1 20 4z", pal: "yellow" },
};

/** What a card shows on its face: a picture, a drawn shape, a number or letter, or the page's word. */
function Face({ item, palette }: { item: Item; palette: string }) {
  const t = useT();
  if (item.word)
    return (
      <Pill
        segments={item.word.segments}
        script={item.word.script}
        card={item.word.card}
        kind={item.word.kind}
        palette={palette}
        size={22}
        // Every card keeps one size: a long verse wraps and shrinks inside it instead of growing it.
        data-fit-tall=""
        data-fit-min="0.3"
      />
    );
  const s = item.shape ? SHAPES[item.shape] : undefined;
  return (
    <span className="nb-memory-pic">
      {item.icon ? (
        // eslint-disable-next-line @next/next/no-img-element -- small local SVGs, no resizing to do
        <img src={pictureSrc(item.icon)} alt="" width={64} height={64} draggable={false} />
      ) : s ? (
        <svg viewBox="0 0 32 32" width={64} height={64} aria-hidden="true" style={pillVars(s.pal)}>
          <path d={s.d} fill="var(--fill)" stroke="var(--line)" strokeWidth={2} strokeLinejoin="round" />
        </svg>
      ) : (
        <span className="nb-memory-glyph">
          {/^\d+$/.test(item.glyph ?? "") ? t.num(Number(item.glyph)) : item.glyph}
        </span>
      )}
      <span className="nb-memory-caption">{item.name}</span>
    </span>
  );
}

/**
 * The themes on the start screen: "Surprise me", the page's words, then each group of picture themes as tiles with
 * a sample picture. The chosen one is pressed; a reader hears each tile's name and whether it is chosen.
 */
function ThemePicker({ theme, onTheme, hasWords }: { theme: string; onTheme: (k: string) => void; hasWords: boolean }) {
  const t = useT();
  const { locale } = useApp();
  const tile = (k: string) => {
    const cover = k === WORDS_THEME ? null : THEMES[k]?.items.find((i) => i.key === THEMES[k].cover);
    return (
      <button
        key={k}
        type="button"
        className="nb-theme-tile nb-tr-press"
        aria-pressed={theme === k}
        onClick={() => onTheme(k)}
      >
        <span className="nb-theme-art" aria-hidden="true">
          {cover ? (
            <Face item={toItem(cover, locale.code)} palette="yellow" />
          ) : (
            <Icon name="book" size={40} tone="lavender" />
          )}
        </span>
        <span className="nb-theme-name">{t(`memory.theme.${k}`)}</span>
      </button>
    );
  };
  return (
    <section className="nb-card nb-anim-rise nb-theme-picker" aria-labelledby="nb-theme-title">
      <div className="nb-spread">
        <h2 id="nb-theme-title" className="nb-h2 nb-m0">
          {t("memory.pickTheme")}
        </h2>
        <button
          type="button"
          className="nb-btn nb-btn-soft"
          onClick={() => {
            const k = surprise(theme, Math.random());
            onTheme(k);
            announce(t("memory.surprised", { theme: t(`memory.theme.${k}`) }));
          }}
        >
          <Icon name="star" size={22} tone="yellow" /> {t("memory.surprise")}
        </button>
      </div>
      {hasWords && <div className="nb-theme-row">{tile(WORDS_THEME)}</div>}
      {THEME_GROUPS.map((g) => (
        <div key={g.key} className="nb-stack-sm nb-theme-set">
          <h3 className="nb-theme-group">{t(`memory.group.${g.key}`)}</h3>
          <div className="nb-theme-row">{g.themes.map(tile)}</div>
        </div>
      ))}
    </section>
  );
}

type GameWord = ReturnType<typeof useGameWords>["words"][number];

/** One pair's face: the page's word, or a theme's picture, shape, number or letter, with the name a reader hears. */
type Item = { id: string; name: string; word?: GameWord; icon?: string; shape?: string; glyph?: string };

const toItem = (i: ThemeItem, locale: string): Item => ({
  id: i.key,
  name: itemName(i, locale),
  icon: i.icon,
  shape: i.shape,
  glyph: i.glyph,
});

function MemoryBoard({
  b,
  theme,
  words,
  best,
  setBest,
}: {
  b: Break;
  theme: string;
  words: GameWord[];
  best: Record<string, number>;
  setBest: React.Dispatch<React.SetStateAction<Record<string, number>>>;
}) {
  const t = useT();
  const { locale } = useApp();
  const sound = useSound();
  const duel = b.mode === "teacher";
  const [round, setRound] = useState(1);
  const items: Item[] =
    theme === WORDS_THEME
      ? words.map((w) => ({ id: w.id, name: spoken(w.segments), word: w }))
      : (THEMES[theme]?.items ?? []).map((i) => toItem(i, locale.code));
  const chosen = shuffled(items, round).slice(0, Number(b.size) || 6);
  const bestKey = `${theme}:${b.size}`;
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

  const wordOf = (w: Item) => w.name;
  const flip = (card: (typeof deck)[number]) => {
    if (r.up.length >= 2 || r.up.includes(card.k) || r.found.includes(card.w.id)) return;
    const up = [...r.up, card.k];
    const pair = up.length === 2 && up[0].split(":")[0] === up[1].split(":")[0];
    // The second card turns back after a moment: a reader hears both words and whether they matched.
    const word = wordOf(card.w);
    const found = r.found.length + (pair ? 1 : 0);
    const by = pair ? { ...r.by, [card.w.id]: r.turn } : r.by;
    const last = pair && found === chosen.length;
    if (last && !duel) setBest((cur) => ({ ...cur, [bestKey]: Math.min(cur[bestKey] ?? Infinity, r.moves + 1) }));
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
          {best[bestKey] !== undefined && (
            <span className="nb-break-side">{t("break.best", { n: t.num(best[bestKey]) })}</span>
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
                  {drawn && <Face item={card.w} palette={done ? (duel ? SIDE[r.by[card.w.id]] : "lime") : "yellow"} />}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {won ? (
        <div className="nb-break-status">
          {(!duel || duelEnd(r.by).cue === "win") && <Celebrate burst={round} />}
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
