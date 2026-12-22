"use client";

import { markStart } from "@/components/app/tour";
import { useToolUse } from "@/components/app/usage";
import Link from "@/components/app/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo } from "react";

import { useScoring, useSound } from "@/components/app/sound";
import { useApp, useT } from "@/components/app/app-data";
import { Companion } from "@/components/app/farida";
import { useGames } from "@/components/app/games";
import { ensureProfile } from "@/components/app/profiles";
import { Dropdown } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { earnedBadges, gameRead, openMistakes, active, scriptOfMistake } from "@/modules/progress/local";
import { PLAYABLE } from "@/modules/games/screens";
import { updateProfile, useDevice } from "@/modules/progress/store";
import { pointsFor } from "@/modules/scoring/engine";
import { seededShuffle } from "@/lib/random";

import type { NurCard } from "@/modules/content/service";

import { HomeworkHead, useHomework } from "./homework-context";
import { StageBar, useStageFocus } from "./stage";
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
export const shuffled = seededShuffle;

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

/**
 * Shared frame for every game screen, on the same stage as the cards challenge (see ./stage): one bar with back,
 * the page box, the game's menu (switch game, this page's mistakes, the mistake bank, a new round), the score,
 * praise, report and the learner, and a thin progress line; the board fills the screen under it.
 */
export function GameShell({
  gameKey,
  from,
  tools,
  onNewRound,
  score,
  progress,
  children,
}: {
  gameKey: string;
  from: string;
  /** The game's own options (rungs, level, board size): a slim row under the bar. */
  tools?: React.ReactNode;
  /** A word game's fresh round: the same words dealt in a new order. */
  onNewRound?: () => void;
  /** The round's points, shown in the bar. */
  score?: number;
  /** Words done of the round's words: the bar's progress line. */
  progress?: { done: number; total: number };
  children: React.ReactNode;
}) {
  useToolUse(`game.${gameKey}`);
  useEffect(() => markStart("game"), []);
  useStageFocus();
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
  /** This room's link with query values changed (null drops one). */
  const href = (to: string, set: Record<string, string | null> = {}) => {
    const q = new URLSearchParams(query.toString());
    if (!q.has("from")) q.set("from", from);
    for (const [k, v] of Object.entries(set)) {
      if (v === null) q.delete(k);
      else q.set(k, v);
    }
    return t.href(`/games/${to}?${q.toString()}`);
  };
  const go = (to: string, set?: Record<string, string | null>) => router.replace(href(to, set), { scroll: false });
  // Games of the same kind share one menu, so a child can switch game without leaving the room.
  const kin =
    game && !homework
      ? games.filter((g) => g.kind === game.kind && (g.kind !== "wordwall" || PLAYABLE.has(g.key)))
      : [];
  // A teacher may hide a game for the class; a link to it shows a note instead of the board.
  const hidden = !homework && Boolean(game) && !games.some((g) => g.key === gameKey);
  // A word game picks its page right here (or the mistake bank), without going back to the games list.
  const word = game?.kind === "wordwall" && !homework;
  const pages = lessons.filter((l) => l.drillable > 0).map((l) => l.bookPage);
  const bank = me ? openMistakes(me).length : 0;
  const at = /^\d+$/.test(from) ? pages.indexOf(Number(from)) : -1;
  const toPage = (n: number) => go(gameKey, { from: String(n), missed: null });
  const page =
    word && at >= 0
      ? {
          id: "nb-game-page",
          value: pages[at],
          last: pages.at(-1) ?? pages[at],
          onGo: (n: number) => {
            // A typed page with no words goes to the nearest page that has some.
            const near = pages.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a), pages[at]);
            toPage(near);
          },
          onPrev: at > 0 ? () => toPage(pages[at - 1]) : null,
          onNext: at < pages.length - 1 ? () => toPage(pages[at + 1]) : null,
        }
      : undefined;
  const choices = [
    ...(missed.size > 0
      ? [
          {
            key: "missed",
            label: t(onlyMissed ? "games.allWords" : "games.onlyMissed", { n: missed.size }),
            icon: <Icon name="flag" size={22} tone="salmon" />,
            current: onlyMissed,
            onSelect: () => go(gameKey, { missed: onlyMissed ? null : "1" }),
          },
        ]
      : []),
    ...(word && bank
      ? [
          {
            key: "bank",
            label: t("games.sourceBank", { n: bank }),
            icon: <Icon name="box" size={22} tone="salmon" />,
            current: from === "bank",
            onSelect: () => go(gameKey, { from: "bank", missed: null }),
          },
        ]
      : []),
    ...(word && from === "bank" && pages.length
      ? [
          {
            key: "pages",
            label: t("games.backToPages"),
            icon: <Icon name="book" size={22} tone="lavender" />,
            onSelect: () => toPage(pages[0]),
          },
        ]
      : []),
    ...(onNewRound
      ? [
          {
            key: "round",
            label: t("games.newRound"),
            icon: <Icon name="review" size={22} tone={pal} />,
            onSelect: onNewRound,
          },
        ]
      : []),
  ];
  // The game's name shows once: on this menu's button, which also switches game.
  const menu = game && (
    <Dropdown
      label={t("games.menu")}
      className="nb-cards-card-menu nb-game-menu"
      title={game.name}
      trigger={
        <b className="nb-game-menu-face">
          <Icon name={game.iconKey} size={22} tone={pal} /> <span>{game.name}</span>
          {from === "bank" && <span className="nb-muted">{t("games.bankShort")}</span>}
        </b>
      }
      groups={[
        ...(kin.length > 1
          ? [
              {
                title: t("games.switch"),
                items: kin.map((g) => ({
                  key: `game-${g.key}`,
                  label: g.name,
                  icon: <Icon name={g.iconKey} size={22} tone={paletteOf(g.fillTokenKey)} />,
                  current: g.key === gameKey,
                  onSelect: () => g.key !== gameKey && go(g.key, { missed: null }),
                })),
              },
            ]
          : []),
        ...(choices.length ? [{ title: t("games.choices"), items: choices }] : []),
      ]}
    />
  );
  // Back goes where every section of the lesson goes back to: the page's menu (a game from the mistake bank, to the
  // games).
  const fromPage = /^\d+$/.test(from);
  const backHref = t.href(fromPage ? `/cards/${from}` : "/games");
  return (
    <main className="nb-page nb-focus nb-cards-lesson nb-game-stage">
      {/* The game's name is the page's heading (shown on the menu's button). */}
      {game && <h1 className="nb-sr-only">{game.name}</h1>}
      <StageBar
        homework={homework}
        back={homework ? undefined : { label: t(fromPage ? "cards.backToMenu" : "nav.games"), href: backHref }}
        page={page}
        menu={homework ? undefined : menu}
        score={score}
        progress={
          progress && progress.total > 0
            ? {
                value: progress.done / progress.total,
                label: t("games.progress", { n: t.num(progress.done), total: t.num(progress.total) }),
              }
            : undefined
        }
      />
      {homework && <HomeworkHead />}
      <HowToPlay gameKey={gameKey} />
      {tools && <div className="nb-game-tools">{tools}</div>}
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

/**
 * "How to play": the same folded button at the top of every game, under its bar. Folded until opened, so the board
 * stays first; its first line is the goal, the others the steps.
 */
export function HowToPlay({ gameKey }: { gameKey: string }) {
  const t = useT();
  const key = `games.howTo.${gameKey}`;
  if (!t.has(key)) return null;
  const [lead, ...steps] = t(key).split("\n");
  return (
    <details className="nb-howto nb-no-print">
      <summary>
        <Icon name="question" size={20} /> {t("games.howToPlay")}
      </summary>
      <div className="nb-howto-body">
        <p className="nb-m0">{lead}</p>
        {steps.length > 0 && (
          <ul>
            {steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        )}
      </div>
    </details>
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
