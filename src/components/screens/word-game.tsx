"use client";

import { useToolUse } from "@/components/app/usage";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";

import { useScoring, useSound } from "@/components/app/sound";
import { useApp, useT } from "@/components/app/app-data";
import { Companion } from "@/components/app/farida";
import { useGames } from "@/components/app/games";
import { ensureProfile } from "@/components/app/profiles";
import { Select } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { Meter, Num, Tag } from "@/components/book/parts";
import { pillVars } from "@/components/book/word";
import { earnedBadges, gameRead, openMistakes, active, scriptOfMistake } from "@/modules/progress/local";
import { PLAYABLE } from "@/modules/games/screens";
import { updateProfile, useDevice } from "@/modules/progress/store";
import { pointsFor } from "@/modules/scoring/engine";

import type { NurCard } from "@/modules/content/service";

import { HomeworkHead, useHomework } from "./homework-context";
import { useLessonLoad } from "./use-lesson";

/** A word the games can show: the lesson's own drillable items, or banked mistakes. */
export type Word = {
  id: string;
  bookPage: number;
  segments: { text: string; role: string }[];
  script: "naskh" | "uthmani";
  cardType: string;
  /** The dataset's card and its section kind, drawn as the book prints it (lesson words only, not banked ones). */
  card?: NurCard | null;
  kind?: string;
};

/** A shuffle that stays the same for one round (seeded by the round number). */
export const shuffled = <T,>(xs: T[], seed: number) =>
  xs
    .map((x, i) => ({ x, k: Math.sin(seed * 9973 + i * 7919) }))
    .sort((a, b) => a.k - b.k)
    .map((v) => v.x);

/** Ids of the words of a page that are still in the learner's mistake bank. */
export function usePageMistakes(from: string) {
  const me = active(useDevice());
  return useMemo(
    () =>
      new Set(
        me && /^\d+$/.test(from)
          ? openMistakes(me)
              .filter((m) => m.bookPage === Number(from))
              .map((m) => m.itemId)
          : [],
      ),
    [me, from],
  );
}

/**
 * The words a game plays with. `ready` is false while the page's words are still loading. With ?missed=1
 * a page's game plays only the words of that page still in the mistake bank (all of them when none is,
 * and the game says so).
 */
export function useGameWords(from: string): { words: Word[]; ready: boolean } {
  const { words, ready } = usePageWords(from);
  const missed = usePageMistakes(from);
  const only = useSearchParams().get("missed") === "1";
  return useMemo(() => {
    const kept = only ? words.filter((w) => missed.has(w.id)) : [];
    return { ready, words: kept.length ? kept : words };
  }, [words, ready, missed, only]);
}

function usePageWords(from: string): { words: Word[]; ready: boolean } {
  const { locale } = useApp();
  const me = active(useDevice());
  const page = from === "bank" || !from ? null : Number(from);
  const { lesson, failed } = useLessonLoad(page, locale.code);
  return useMemo(() => {
    if (from === "bank")
      return {
        ready: true,
        words: me
          ? openMistakes(me).map((m) => ({
              id: m.itemId,
              bookPage: m.bookPage,
              segments: m.segments,
              script: scriptOfMistake(m),
              cardType: "normal",
            }))
          : [],
      };
    // A page that does not exist (or could not load) has no words: the games say so instead of waiting.
    if (!lesson) return { ready: failed, words: [] };
    return {
      ready: true,
      words: lesson.sections.flatMap((s) =>
        s.items
          .filter((i) => i.isDrillable)
          .map((i) => ({
            id: i.id,
            bookPage: lesson.bookPage,
            segments: i.segments,
            script: i.script,
            cardType: i.cardType,
            card: i.card,
            kind: s.kind,
          })),
      ),
    };
  }, [from, lesson, failed, me]);
}

/** Grades one word on a word-wall game: scores it, keeps the points and banks a miss on this device. */
export function useGradeWord() {
  const { catalog } = useApp();
  const t = useT();
  const device = useDevice();
  const play = useSound();
  const scoring = useScoring();
  return (word: Word, result: "correct" | "wrong") => {
    play(result === "correct" ? "correct" : "again");
    const rules = scoring;
    if (!rules) return 0;
    const points = pointsFor(rules, { surface: "wordwall", cardTypeKey: word.cardType, result });
    updateProfile(ensureProfile(device, catalog, t("profile.defaultName")).id, (p) => {
      const next = gameRead(
        p,
        rules,
        {
          itemId: word.id,
          bookPage: word.bookPage,
          segments: word.segments,
          script: word.script,
          card: word.card?.id,
          result,
        },
        points,
      );
      return { ...next, badges: [...new Set([...p.badges, ...earnedBadges(next, catalog.badges)])] };
    });
    return points;
  };
}

/** Palette of a game from its fill token (color.pill.<palette>.fill). */
export const paletteOf = (fillTokenKey?: string, fallback = "lavender") => fillTokenKey?.split(".")[2] ?? fallback;

/** Shared frame for every game screen: back to the games, the game's tag and any tools on the same row. */
export function GameShell({
  gameKey,
  from,
  tools,
  onNewRound,
  children,
}: {
  gameKey: string;
  from: string;
  tools?: React.ReactNode;
  /** A word game's fresh round: the same words dealt in a new order. */
  onNewRound?: () => void;
  children: React.ReactNode;
}) {
  useToolUse(`game.${gameKey}`);
  const { catalog, lessons } = useApp();
  const router = useRouter();
  const me = active(useDevice());
  const games = useGames();
  const t = useT();
  const game = catalog.games.find((g) => g.key === gameKey);
  const pal = paletteOf(game?.fillTokenKey);
  // Played from a homework link: just this page's game, with nothing that leads away from it.
  const homework = Boolean(useHomework());
  const query = useSearchParams();
  const missed = usePageMistakes(from);
  const onlyMissed = query.get("missed") === "1";
  /** This room's link with one query value changed (null drops it). */
  const href = (to: string, key?: string, value?: string | null) => {
    const q = new URLSearchParams(query.toString());
    if (!q.has("from")) q.set("from", from);
    if (key) {
      if (value === null || value === undefined) q.delete(key);
      else q.set(key, value);
    }
    return t.href(`/games/${to}?${q.toString()}`);
  };
  // The word games share one tab row, so a child can switch game without leaving the room.
  const tabs =
    game?.kind === "wordwall" && !homework ? games.filter((g) => g.kind === "wordwall" && PLAYABLE.has(g.key)) : [];
  // A teacher may hide a game for the class; a link to it shows a note instead of the board.
  const hidden = !homework && Boolean(game) && !games.some((g) => g.key === gameKey);
  // A word game picks its page right here (or the mistake bank), without going back to the games list.
  const bank = me ? openMistakes(me).length : 0;
  const sources =
    game?.kind === "wordwall" && !homework
      ? [
          ...lessons
            .filter((l) => l.drillable > 0)
            .map((l) => ({
              value: String(l.bookPage),
              label: t("games.sourcePage", { page: l.bookPage, title: l.title }),
            })),
          ...(bank ? [{ value: "bank", label: t("games.sourceBank", { n: bank }) }] : []),
        ]
      : [];
  const picker = sources.length > 0 && (
    <div className="nb-game-source">
      <Select
        label={t("games.source")}
        value={sources.some((o) => o.value === from) ? from : sources[0].value}
        onChange={(v) => {
          const q = new URLSearchParams(query.toString());
          q.set("from", v);
          q.delete("missed");
          router.replace(t.href(`/games/${gameKey}?${q.toString()}`), { scroll: false });
        }}
        options={sources}
      />
      {onNewRound && (
        <button
          type="button"
          className="nb-btn nb-btn-soft nb-game-new"
          title={t("games.newRound")}
          onClick={onNewRound}
        >
          <Icon name="review" size={20} tone={pal} /> <span>{t("games.newRound")}</span>
        </button>
      )}
    </div>
  );
  return (
    <main className="nb-page nb-narrow-wide">
      <div className="nb-spread">
        {homework ? (
          <HomeworkHead />
        ) : (
          <Link href={t.href(`/games${/^\d+$/.test(from) ? `?page=${from}` : ""}`)} className="nb-btn nb-btn-quiet">
            <Icon name="back" size={20} tone="lavender" /> {t("nav.games")}
          </Link>
        )}
        {/* The game's name is the page's heading (shown as its tag). */}
        {game && <h1 className="nb-sr-only">{game.name}</h1>}
        <div className="nb-row">
          {game && (
            <Tag palette={pal} aria-hidden="true">
              <Icon name={game.iconKey} size={18} tone={pal} /> {game.name}
            </Tag>
          )}
          {tools}
        </div>
      </div>
      {!homework && (tabs.length > 1 || missed.size > 0) && (
        <div className="nb-game-room-bar">
          {tabs.length > 1 && (
            <nav className="nb-game-tabs" aria-label={t("games.switch")}>
              {tabs.map((g) => {
                const p = paletteOf(g.fillTokenKey);
                return (
                  <Link
                    key={g.key}
                    href={href(g.key)}
                    replace
                    className="nb-game-tab nb-tr-press"
                    aria-current={g.key === gameKey ? "page" : undefined}
                    title={g.name}
                    style={pillVars(p)}
                  >
                    <Icon name={g.iconKey} size={24} tone={p} />
                    <span>{g.name}</span>
                  </Link>
                );
              })}
            </nav>
          )}
          {missed.size > 0 && (
            <Link
              href={href(gameKey, "missed", onlyMissed ? null : "1")}
              replace
              className="nb-game-missed nb-tr-press"
              aria-pressed={onlyMissed}
              role="button"
            >
              <Icon name="flag" size={20} tone="salmon" /> {t("games.onlyMissed", { n: missed.size })}
            </Link>
          )}
        </div>
      )}
      {picker}
      {onlyMissed && missed.size === 0 && /^\d+$/.test(from) && (
        <p className="nb-note nb-m0" role="status">
          <Icon name="flag" size={20} tone="salmon" /> {t("games.noMissedHere")}
        </p>
      )}
      {hidden ? (
        <section className="nb-card nb-anim-rise nb-empty">
          <Companion size={96} className="nb-self-center" />
          <p className="nb-muted nb-center nb-m0">{t("games.hiddenByTeacher")}</p>
        </section>
      ) : (
        children
      )}
    </main>
  );
}

/** Shown instead of a board when the chosen page has no words to read aloud (an intro page, say). */
export function NoWords({ from, loading }: { from: string; loading?: boolean }) {
  const t = useT();
  return (
    <section className="nb-card nb-anim-rise nb-empty" aria-busy={loading || undefined}>
      {loading ? (
        <p className="nb-muted nb-center nb-m0">{t("games.loading")}</p>
      ) : (
        <>
          <Companion size={96} className="nb-self-center" />
          <h2 className="nb-h2 nb-center">{t(from === "bank" ? "games.noBankWords" : "games.noWords")}</h2>
          <p className="nb-muted nb-center nb-m0">
            {t(from === "bank" ? "games.noBankWordsText" : "games.noWordsText")}
          </p>
          <Link href={t.href("/games")} className="nb-btn nb-btn-soft nb-self-center">
            {t("games.pickPage")}
          </Link>
        </>
      )}
    </section>
  );
}

/** The side panel every word game shares: words done, points and tries. */
export function RoundPanel({
  done,
  total,
  points,
  tries,
  palette,
  extra,
}: {
  done: number;
  total: number;
  points: number;
  tries: number;
  palette: string;
  extra?: React.ReactNode;
}) {
  const t = useT();
  return (
    <section className="nb-card">
      <h2 className="nb-h2">{t("ladder.round")}</h2>
      <div className="nb-spread">
        <span className="nb-muted">{t("games.words")}</span>
        <b>{t("ladder.of", { n: done, total })}</b>
      </div>
      <Meter value={total ? done / total : 0} palette={palette} label={t("games.words")} />
      <div className="nb-spread">
        <span className="nb-muted">{t("ladder.points")}</span>
        <b>
          <Num n={points} />
        </b>
      </div>
      <div className="nb-spread">
        <span className="nb-muted">{t("ladder.tries")}</span>
        <b>
          <Num n={tries} />
        </b>
      </div>
      {extra}
    </section>
  );
}
