"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { cheerFarida } from "@/components/app/farida";
import { ensureProfile } from "@/components/app/profiles";
import { useGames } from "@/components/app/games";
import { useScoring, useSettings, useSound } from "@/components/app/sound";
import type { Lesson } from "@/modules/content/service";
import { PLAYABLE } from "@/modules/games/screens";
import { active, type CardRead, type Draft, earnedBadges, finishLesson, withDraft } from "@/modules/progress/local";
import { skillLevelOf, unitsOf } from "@/modules/progress/skill";
import { updateProfile, useDevice } from "@/modules/progress/store";
import { summarize } from "@/modules/scoring/engine";

import { ConnectFour, TicTacToe } from "./break-games";
import { MemoryMatch } from "./memory-game";
import { DotsAndBoxes } from "./dots-game";
import { MancalaGame } from "./mancala-game";
import { RockPaperScissors } from "./rps-game";
import { TeacherSays } from "./teacher-says";
import { WordSearch } from "./wordsearch-game";
import { paletteOf } from "./page-view";
import type { ResultData } from "./result";
import { shuffled } from "./word-game";

/** The short games that can pause a deck, by game key. */
export const BREAKS: Record<string, (p: { from: string; embedded?: boolean }) => React.ReactNode> = {
  xo: TicTacToe,
  connect4: ConnectFour,
  memory: MemoryMatch,
  dots: DotsAndBoxes,
  wordsearch: WordSearch,
  mancala: MancalaGame,
  teacherSays: TeacherSays,
  rps: RockPaperScissors,
};

/** Pick a cheer by weight. */
/** Share of each card kind in a session's random draw (the rest are normal cards). */
const RANDOM_KINDS: [string, number][] = [
  ["speed", 0.15],
  ["golden", 0.15],
  ["danger", 0.1],
];

let draw = typeof window === "undefined" ? 0 : Math.random();
const readDraw = () => draw;
const noDraw = () => null;
const noSubscribe = () => () => {};

/** The kind of the n-th card for a session seed: the same answer for the whole round. */
export function randomKind(seed: number, n: number) {
  const r = Math.abs(Math.sin((seed * 1e6 + n) * 12.9898) * 43758.5453) % 1;
  let edge = 0;
  for (const [kind, share] of RANDOM_KINDS) {
    edge += share;
    if (r < edge) return kind;
  }
  return "normal";
}

export function cheerOf(list: { text: string; weight: number }[], seed: number) {
  const total = list.reduce((n, m) => n + m.weight, 0);
  let x = (seed * 9301 + 49297) % 233280;
  x = (x / 233280) * total;
  for (const m of list) if ((x -= m.weight) < 0) return m.text;
  return list[0]?.text ?? "";
}

/** A learner's choice on this device first, then their class's, then the platform setting, then the fallback. */
export const useLessonSetting = useSettings;

/**
 * One reading session of a page's cards, shared by the book view and the cards view: the deck in order (or
 * shuffled), grading with sound and confetti, the speed timer, game breaks inside the deck, and the
 * finished session folded into the learner's profile on this device.
 *
 * `running` is true while the deck is on screen (the speed timer only counts then).
 * `breaksOn` lets a screen switch the in-deck breaks off for this session.
 * `keep` saves the challenge as it goes, so leaving never asks: by setting lesson.leaveMode, after every card
 * (the learner comes back to it), or by finishing with the cards read when the screen is left.
 */
export function useCardSession(
  lesson: Lesson,
  { running, breaksOn = true, keep = false }: { running: boolean; breaksOn?: boolean; keep?: boolean },
) {
  const { catalog, feedback, lessons } = useApp();
  const t = useT();
  const device = useDevice();
  const play = useSound();
  const setting = useLessonSetting();
  const games = useGames();
  const rules = useScoring();
  // The teacher or a parent always grades the cards (the user's call, 2026-12-03).
  const grader = "teacher" as const;
  const shuffle = setting<boolean>("lesson.shuffleCards", false) === true;
  const noPenalty = setting("lesson.noPenalty", false);
  const speedSeconds = setting("lesson.speedTimerSeconds", 10);
  // With the speed timer off (a child who needs more time, a screen reader), speed cards are dealt as plain cards.
  const speedOn = setting<boolean>("lesson.speedTimer", true) !== false;
  // A short session deals this many cards of the page ("all": the whole page). Each finished session moves on
  // to the next cards, so a page is covered over a few sessions, and counts as read once all are covered.
  const perSession = Number(setting<string>("lesson.sessionLength", "all")) || 0;
  // Leaving a challenge half read: "resume" keeps it to come back to, "finish" ends it with the cards read.
  const leaveMode = keep ? (setting<string>("lesson.leaveMode", "resume") === "finish" ? "finish" : "resume") : null;

  const [round, setRound] = useState(1);
  const [i, setI] = useState(0);
  const [reads, setReads] = useState<CardRead[]>([]);
  const [result, setResult] = useState<ResultData | null>(null);
  const [burst, setBurst] = useState(0);
  const [breakGame, setBreakGame] = useState<string | null>(null);
  const [onBreak, setOnBreak] = useState(false);
  // A challenge taken up again: its cards as they were dealt (in their order and kinds), not a new deal.
  const [dealt, setDealt] = useState<Draft["deck"] | null>(null);
  // Cards of this page already read in earlier short sessions, taken while no card has been read yet (the device
  // loads after the first paint), so finishing this session does not change its cards under the result screen.
  const coveredNow = active(device)?.passes[String(lesson.bookPage)]?.covered ?? 0;
  const [coveredAtStart, setCoveredAtStart] = useState(coveredNow);
  if (reads.length === 0 && !result && coveredAtStart !== coveredNow) setCoveredAtStart(coveredNow);

  // A random draw of card kinds, made in the browser (the server page has none); each round and each visit draws again.
  const drawn = useSyncExternalStore(noSubscribe, readDraw, noDraw);
  const seed = drawn === null ? null : drawn + round;
  useEffect(() => () => void (draw = Math.random()), []);

  const all = useMemo(
    () =>
      lesson.sections.flatMap((s) =>
        s.items
          .map((it, idx) => ({
            it,
            kind: s.kind,
            palette: paletteOf(s, it, idx, catalog.palette),
          }))
          .filter(({ it }) => it.isDrillable && s.kind !== "rule_definition"),
      ),
    [lesson, catalog.palette],
  );
  const short = perSession > 0 && all.length > perSession;
  const cards = useMemo(() => {
    if (dealt) {
      const byId = new Map(all.map((c) => [c.it.id, c]));
      return dealt.flatMap(({ id, type }) => {
        const c = byId.get(id);
        return c ? [{ ...c, it: { ...c.it, cardType: type } }] : [];
      });
    }
    // The next cards after those already covered; the last part of a page may be shorter.
    const start = coveredAtStart % all.length;
    const part = short ? all.slice(start, start + perSession) : all;
    const deck = shuffle ? shuffled(part, round) : part;
    // Each card's kind is drawn at random for this session; the kind stored with the word is not used.
    if (seed === null) return deck;
    return deck.map((c, n) => {
      const drawn = randomKind(seed, n);
      return { ...c, it: { ...c.it, cardType: drawn === "speed" && !speedOn ? "normal" : drawn } };
    });
  }, [all, short, shuffle, round, seed, speedOn, perSession, coveredAtStart, dealt]);
  const card = cards[i];

  // Breaks fall inside the deck (the one at the end is offered on the result screen).
  const breakGames = games.filter((g) => g.kind === "break" && PLAYABLE.has(g.key) && BREAKS[g.key]);
  const breakAt =
    breaksOn && setting("games.breaksEnabled", true)
      ? [
          ...new Set(
            setting<number[]>("games.breakPositions", [])
              .map((p) => Math.round(p * cards.length))
              .filter((n) => n > 0 && n < cards.length),
          ),
        ]
      : [];

  // Right answers in a row at the end of the session (all of them when none was wrong).
  const lastWrong = reads.findLastIndex((r) => r.result !== "correct");
  const streak = reads.length - 1 - lastWrong;
  // Some seeded cheers are empty (they were emoji only); those are skipped.
  const cheers = feedback.filter((f) => f.kind === "correct" && f.text.trim());
  const cheer = streak > 0 && cheers.length > 0 ? cheerOf(cheers, reads.length) : null;
  // "Sounds and cheers" covers the confetti too; reduced motion hides it (book.css).
  const celebrate = setting<boolean>("sound.enabled", true) !== false;

  // Speed cards count down in tenths of a second; a right read after the timer still scores, at the late rate.
  const timed = card?.it.cardType === "speed";
  const [tenths, setTenths] = useState(speedSeconds * 10);
  const [cardKey, setCardKey] = useState("");
  const thisKey = `${round}:${i}`;
  if (cardKey !== thisKey) {
    setCardKey(thisKey);
    setTenths(speedSeconds * 10);
  }
  useEffect(() => {
    if (!timed || !running || onBreak || tenths <= 0) return;
    const id = setTimeout(() => setTenths((n) => n - 1), 100);
    return () => clearTimeout(id);
  }, [timed, running, onBreak, tenths]);
  /** Whole seconds left on a speed card (rounded up, so "1" shows until the very end). */
  const left = Math.ceil(tenths / 10);

  /** Points so far this session, scored as the finished session will be (shown live in the cards view). */
  const points = rules
    ? summarize(
        rules,
        reads.map((r) => ({ ...r, surface: "card" as const })),
      ).score
    : 0;

  const toCard = (n: number) => setI(Math.min(Math.max(n, 0), cards.length - 1));

  const grade = (res: "correct" | "wrong") => {
    if (!card || !rules) return;
    play(i + 1 < cards.length ? (res === "correct" ? "correct" : "again") : "finish");
    // Going back to a card and grading it again replaces its earlier grade.
    const nextReads = [
      ...reads.filter((r) => r.itemId !== card.it.id),
      {
        itemId: card.it.id,
        cardTypeKey: card.it.cardType,
        segments: card.it.segments,
        card: card.it.card?.id,
        script: card.it.script,
        result: res,
        gradedBy: grader,
        timedOut: timed && left <= 0,
        noPenalty,
      },
    ];
    setReads(nextReads);
    if (leaveMode === "resume" && i + 1 < cards.length) keepDraft(nextReads, i + 1);
    if (res === "correct") {
      setBurst((n) => n + 1);
      // Every ten right answers in a row, Farida comes to cheer.
      const run = nextReads.length - 1 - nextReads.findLastIndex((r) => r.result !== "correct");
      if (run > 0 && run % 10 === 0) cheerFarida("streak", { n: run });
    }
    if (i + 1 < cards.length) {
      setI(i + 1);
      if (breakAt.includes(i + 1) && breakGames.length) {
        setBreakGame(breakGames[breakAt.indexOf(i + 1) % breakGames.length].key);
        setOnBreak(true);
      }
      return;
    }
    finish(nextReads);
  };

  /** This page's half-read challenge, as kept on the device (only while its cards are still those of the page). */
  const page = lesson.bookPage;
  const kept = leaveMode === "resume" ? active(device)?.drafts[String(page)] : undefined;
  const draft = kept && kept.deck.length && kept.deck.every((d) => all.some((c) => c.it.id === d.id)) ? kept : null;

  /** Saves where the learner is: the cards as dealt, the next card and the grades so far. */
  const keepDraft = (nextReads: CardRead[], at: number) => {
    const me = ensureProfile(device, catalog, t("profile.defaultName"));
    const deck = cards.map((c) => ({ id: c.it.id, type: c.it.cardType }));
    updateProfile(me.id, (p) => withDraft(p, page, { deck, i: at, reads: nextReads, at: new Date().toISOString() }));
  };

  /** Fold the reads into the active device profile (one is created on first use) and show the result. */
  const finish = (nextReads: CardRead[], quiet = false) => {
    if (!rules) return;
    const me = ensureProfile(device, catalog, t("profile.defaultName"));
    const part = short ? { cards: cards.length, total: all.length } : undefined;
    const done = finishLesson(me, rules, lesson.bookPage, nextReads, new Date(), part);
    const before = new Set(me.badges);
    const badges = earnedBadges(done.profile, catalog.badges);
    const profile = {
      ...done.profile,
      badges: [...new Set([...me.badges, ...badges])],
    };
    // The challenge is done: a half-read copy of it is not offered again.
    updateProfile(me.id, () => withDraft(profile, page, null));
    if (quiet) return;
    // A new level, else a page done well (two stars or more, as the result title says), brings Farida.
    const level = (p: typeof me) => skillLevelOf(unitsOf(lessons, p)).current;
    const now = level(profile);
    if (now.position > level(me).position) cheerFarida("level", { name: t(now.key) });
    else if (done.summary.stars >= 2) cheerFarida("page", { page: lesson.bookPage });
    setResult({
      summary: done.summary,
      missed: done.missed,
      newBadges: badges.filter((b) => !before.has(b)),
      profile,
      total: nextReads.length,
      pass: done.pass,
    });
  };

  const restart = () => {
    setDealt(null);
    setReads([]);
    setI(0);
    setResult(null);
    setOnBreak(false);
    setRound(round + 1);
  };

  /** Take up the half-read challenge where it was left. */
  const takeUp = () => {
    if (!draft) return;
    setDealt(draft.deck);
    setReads(draft.reads);
    setI(Math.min(draft.i, draft.deck.length - 1));
    setResult(null);
    setOnBreak(false);
  };
  /** Drop the half-read challenge and deal a new one. */
  const startOver = () => {
    const me = active(device);
    if (me) updateProfile(me.id, (p) => withDraft(p, page, null));
    restart();
  };

  // "Finish" mode: leaving the screen (another page, closing the tab) ends the challenge with the cards read, quietly.
  const leaveRef = useRef<() => void>(() => {});
  useEffect(() => {
    leaveRef.current = () => {
      if (leaveMode !== "finish" || !reads.length || result) return;
      finish(reads, true);
      restart();
    };
  });
  useEffect(() => {
    const go = () => leaveRef.current();
    window.addEventListener("pagehide", go);
    return () => {
      window.removeEventListener("pagehide", go);
      go();
    };
  }, []);

  return {
    leaveMode,
    /** The half-read challenge to take up ("resume" mode): the card to go on from and how many there are. */
    draft: draft ? { n: Math.min(draft.i, draft.deck.length - 1) + 1, total: draft.deck.length } : null,
    takeUp,
    startOver,
    /** "Finish" mode: end the challenge with the cards read, without its result screen (the learner is leaving). */
    finishQuietly: () => leaveRef.current(),
    cards,
    card,
    i,
    toCard,
    reads,
    result,
    grade,
    /** End the challenge early, keeping the cards read so far (nothing to keep: back to the start). */
    finishEarly: () => (reads.length ? finish(reads) : undefined),
    /** Tenths of a second left on a speed card, and the full time. */
    tenths,
    speedSeconds,
    restart,
    points,
    timed,
    left,
    streak,
    cheer,
    burst,
    celebrate,
    breakGames,
    breakGame,
    setBreakGame,
    BreakGame: breakGame ? BREAKS[breakGame] : undefined,
    onBreak,
    resume: () => setOnBreak(false),
  };
}
