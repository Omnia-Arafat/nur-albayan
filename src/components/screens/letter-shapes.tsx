"use client";

import { useToolUse } from "@/components/app/usage";
import Link from "@/components/app/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { ensureProfile } from "@/components/app/profiles";
import { useGames } from "@/components/app/games";
import { useDir, useShortcuts } from "@/components/app/keys";
import { useScoring, useSetting, useSound } from "@/components/app/sound";
import { Celebrate } from "@/components/book/celebrate";
import { Dropdown, Seg } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { Num, Tag } from "@/components/book/parts";
import { pillVars } from "@/components/book/word";
import { PLAYABLE } from "@/modules/games/screens";
import { ariaKeys } from "@/modules/keyboard/keys";
import { addEffort, earnedBadges } from "@/modules/progress/local";
import { updateProfile, useDevice } from "@/modules/progress/store";
import { pointsFor, summarize, type ScoredAttempt } from "@/modules/scoring/engine";
import {
  POSITIONS,
  type Question,
  type Step,
  breakQuizzes,
  joined,
  joining,
  shapeLetter,
  shapes,
  stepAt,
  stepsOf,
} from "@/modules/shapes/shapes";

import { KindTag } from "./card-kind";
import { BREAKS, randomKind } from "./card-session";
import { LeaveDialog, StageBar, useLeaveGuard, useStageFocus } from "./stage";

const STEPS = stepsOf(shapes.letters, shapes.groupSize);
const QUIZZES = STEPS.filter((s) => s.kind === "quiz").length;
const PALETTE = { start: "lime", middle: "yellow", end: "pink" } as const;

const noSubscribe = () => () => {};
const browserDraw = () => Math.floor(Math.random() * 1e6);
const serverDraw = () => null;
let seedNow = 0;
const readSeed = () => (seedNow ||= browserDraw());

/**
 * Keys stay quiet while a menu is open or a break game (which may use the arrows) is on screen. A key held down
 * counts once, so it does not run past a quiz's result.
 */
const keysFree = (e: KeyboardEvent) => {
  if (e.repeat) return false;
  const at = document.activeElement;
  if (document.querySelector("[role=menu], [role=listbox], .nb-shapes-break")) return false;
  return !at || at === document.body || Boolean(at.closest("main"));
};

/** Marks the history entry a half-done quiz adds. */
const isHeld = () => Boolean((window.history.state as { nbHeld?: unknown } | null)?.nbHeld);

/**
 * The browser's (or phone's) back asks too while a quiz is half done: the quiz adds one history entry of the same
 * screen, so back lands here instead of on the page's menu. Once the quiz is over, that entry is passed over.
 */
function useBackGuard(busy: boolean, ask: (leave: () => void) => void, toMenu: () => void) {
  const held = useRef(false);
  const off = useRef(false);
  const hold = () => {
    held.current = true;
    window.history.pushState({ nbHeld: true }, "", window.location.href);
  };
  useEffect(() => {
    held.current = isHeld();
  }, []);
  useEffect(() => {
    if (busy && !held.current) hold();
  }, [busy]);
  const onPop = useEffectEvent(() => {
    if (off.current || !held.current || isHeld()) return;
    if (!busy) {
      off.current = true;
      if (window.history.length > 2) window.history.back();
      else toMenu();
      return;
    }
    hold();
    ask(() => {
      off.current = true;
      // Opened straight at this address: nothing lies behind, so back means the page's menu.
      if (window.history.length > 2) window.history.go(-2);
      else toMenu();
    });
  });
  useEffect(() => {
    const listen = () => onPop();
    window.addEventListener("popstate", listen);
    return () => window.removeEventListener("popstate", listen);
  }, []);
}

/** A shape's spoken name (its letter and how it joins): the bare shapes all read out the same. */
function useShapeName() {
  const t = useT();
  return (shape: string) =>
    t("shapes.name", { letter: shapeLetter(shape), joining: t(`shapes.join.${joining(shape)}`) });
}

/**
 * Letter shapes, the original site's special page 6: every letter at the start, middle and end of a word with
 * an example, a quiz on the shapes after each group of letters (the site's card kinds and points), and the
 * site's game breaks between the quizzes.
 */
export function LetterShapes({ page }: { page: number }) {
  useToolUse("shapes");
  const t = useT();
  const dir = useDir();
  const router = useRouter();
  const nameOf = useShapeName();
  const { locale } = useApp();
  // The address names the step, so a reload or a shared link opens there (the server reads the same address).
  const asked = useSearchParams().get("at");
  const [at, setAt] = useState(() => stepAt(asked, STEPS.length));
  const [quiz, setQuiz] = useState<"fresh" | "half" | "done">("fresh");
  const step = STEPS[at];
  const head = useRef<HTMLHeadingElement>(null);
  useStageFocus();
  const { leaving, guard, guardLink, stay, leave } = useLeaveGuard(quiz === "half");
  const go = (n: number) => {
    const to = Math.min(Math.max(n, 0), STEPS.length - 1);
    if (to === at) return;
    guard(() => {
      setQuiz("fresh");
      setAt(to);
      // Replaced, not pushed: the browser's back still goes to the page's menu. The router keeps its own state.
      window.history.replaceState({ nbHeld: isHeld() }, "", `?at=${to + 1}`);
    });
  };
  const label = (s: Step) =>
    s.kind === "letter"
      ? t("shapes.letter", { letter: s.letter.letter })
      : t("shapes.quiz", { n: t.num(s.group + 1), from: s.from, to: s.to });
  const menuHref = t.href(`/cards/${page}`);
  useBackGuard(quiz === "half", guard, () => router.push(menuHref));
  const last = at === STEPS.length - 1;
  // While a quiz is on, its own big button is the way on: the bar's Next steps back.
  const quiet = step.kind === "quiz" && quiz !== "done";
  const nextClass = `nb-btn nb-w-auto ${quiet ? "nb-btn-soft" : "nb-btn-ok"}`;
  // An icon on a light button needs its own colour to show.
  const nextTone = quiet ? "lavender" : undefined;

  useShortcuts(
    {
      // In an unfinished quiz, forward belongs to the quiz itself (the next question, once answered).
      ...((step.kind === "letter" || quiz === "done") && { "book.next": () => go(at + 1) }),
      "book.prev": () => go(at - 1),
      "book.first": () => go(0),
      "book.last": () => go(STEPS.length - 1),
      // Escape goes back to the page's menu, as in the cards lesson.
      "cards.back": () => guard(() => router.push(menuHref)),
    },
    keysFree,
  );

  // A new step takes the focus to its heading, so a screen reader starts reading there.
  const shown = useRef(at);
  useEffect(() => {
    if (shown.current === at) return;
    shown.current = at;
    head.current?.focus();
  }, [at]);

  return (
    <main className="nb-page nb-lesson nb-focus nb-cards-lesson nb-shapes">
      {/* The lesson's stage: back to the page's menu, the steps in the bar's menu, and where the reader is. */}
      <StageBar
        back={{ label: t("cards.backToMenu"), href: menuHref }}
        guardLink={guardLink}
        menu={
          <Dropdown
            label={t("shapes.jump")}
            className="nb-cards-card-menu"
            trigger={<b>{label(step)}</b>}
            groups={[
              {
                items: STEPS.map((s, n) => ({
                  key: String(n),
                  label: label(s),
                  icon: <Icon name={s.kind === "quiz" ? "flag" : "text"} size={20} />,
                  current: n === at,
                  onSelect: () => go(n),
                })),
              },
            ]}
          />
        }
        progress={{
          value: (at + 1) / STEPS.length,
          label: t("shapes.stepOf", { n: t.num(at + 1), total: t.num(STEPS.length) }),
        }}
      />
      <h1 className="nb-sr-only">{t("shapes.title")}</h1>

      {step.kind === "letter" ? (
        <section className="nb-shapes-letter nb-anim-rise" key={at} aria-labelledby="nb-shapes-head">
          <h2 id="nb-shapes-head" ref={head} tabIndex={-1} className="nb-sr-only">
            {label(step)}
          </h2>
          <div className="nb-shapes-cols" dir="rtl">
            {POSITIONS.map((p) => {
              const d = step.letter[p];
              return (
                <article key={p} className="nb-card nb-shapes-col" style={pillVars(PALETTE[p])}>
                  <Tag palette={PALETTE[p]}>{t(`shapes.${p}`)}</Tag>
                  <p
                    className="nb-shapes-big"
                    lang="ar"
                    aria-hidden="true"
                    data-many={d.shapes.length > 3 || undefined}
                  >
                    {d.shapes.join("  ")}
                  </p>
                  <span className="nb-sr-only" lang={locale.code}>
                    {t("shapes.shapesOf", { list: d.shapes.map(nameOf).join(t("a11y.sep")) })}
                  </span>
                  <hr className="nb-shapes-line" />
                  <p className="nb-shapes-word" lang="ar">
                    {joined(d.word)[0]}
                    <mark className="nb-shapes-mark">{d.word[1]}</mark>
                    {joined(d.word)[2]}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <Quiz
          key={at}
          step={step}
          headRef={head}
          title={label(step)}
          page={page}
          paused={leaving}
          onHalf={() => setQuiz("half")}
          onDone={() => setQuiz("done")}
        />
      )}

      {/* The one way through the activity, in the same place on every step. */}
      <nav className="nb-shapes-bar" aria-label={t("shapes.nav")}>
        <button
          type="button"
          className="nb-btn nb-btn-soft nb-w-auto"
          disabled={at === 0}
          aria-keyshortcuts={ariaKeys("book.prev", dir)}
          onClick={() => go(at - 1)}
        >
          <Icon name="back" size={20} tone={at === 0 ? "gray" : "lavender"} /> {t("shapes.prev")}
        </button>
        <span className="nb-muted">{t("shapes.stepOf", { n: t.num(at + 1), total: t.num(STEPS.length) })}</span>
        {last ? (
          <Link href={menuHref} className={nextClass} onClick={guardLink(menuHref)}>
            {t("lesson.pageTag", { page: t.num(page) })} <Icon name="forward" size={20} tone={nextTone} />
          </Link>
        ) : (
          <button
            type="button"
            className={nextClass}
            aria-keyshortcuts={ariaKeys("book.next", dir)}
            onClick={() => go(at + 1)}
          >
            {STEPS[at + 1].kind === "quiz" ? t("shapes.toQuiz") : t("shapes.next")}{" "}
            <Icon name="forward" size={20} tone={nextTone} />
          </button>
        )}
      </nav>

      {leaving && (
        <LeaveDialog
          title={t("shapes.leave.title")}
          text={t("shapes.leave.text")}
          leaveLabel={t("shapes.leave.go")}
          stayLabel={t("shapes.leave.stay")}
          onLeave={leave}
          onStay={stay}
        />
      )}
    </main>
  );
}

type Answer = { picked: string; right: boolean; late: boolean; points: number };

function Quiz({
  step,
  headRef,
  title,
  page,
  paused,
  onHalf,
  onDone,
}: {
  step: Extract<Step, { kind: "quiz" }>;
  headRef: React.RefObject<HTMLHeadingElement | null>;
  title: string;
  page: number;
  /** The leave question is open: a speed question's clock waits. */
  paused: boolean;
  /** A first answer is given: leaving now loses it. */
  onHalf: () => void;
  onDone: () => void;
}) {
  const { catalog, locale } = useApp();
  const t = useT();
  const dir = useDir();
  const nameOf = useShapeName();
  const device = useDevice();
  const play = useSound();
  const games = useGames();
  const rules = useScoring();
  const noPenalty = useSetting<boolean>("lesson.noPenalty", false) === true;
  const speedOn = useSetting<boolean>("lesson.speedTimer", true) !== false;
  const speedSeconds = useSetting<number>("lesson.speedTimerSeconds", 10);
  const breaksOn = useSetting<boolean>("games.breaksEnabled", true) !== false;
  const positions = useSetting<number[]>("games.breakPositions", []);
  const celebrate = useSetting<boolean>("sound.enabled", true) !== false;
  const seed = useSyncExternalStore(noSubscribe, readSeed, serverDraw);

  const [qi, setQi] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [done, setDone] = useState<{ score: number; stars: number; correct: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const breakGames = games.filter((g) => g.kind === "break" && PLAYABLE.has(g.key) && BREAKS[g.key]);
  const [breakGame, setBreakGame] = useState<string | null>(null);
  const breakHere = breaksOn && breakGames.length > 0 && breakQuizzes(QUIZZES, positions).has(step.group);

  const q: Question = step.questions[qi];
  const drawn = seed === null ? "normal" : randomKind(seed + step.group, qi);
  const kind = drawn === "speed" && !speedOn ? "normal" : drawn;
  const worth = rules?.cardTypes[kind];
  const answer = answers[qi];
  // On a phone the next button lands under the fold once an answer is chosen: it is brought into sight.
  const nextRef = useRef<HTMLButtonElement>(null);
  const answered = Boolean(answer);
  useEffect(() => {
    if (answered) nextRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [answered, qi]);

  // Speed questions count down in tenths of a second; a right answer after the time still scores, at the late rate.
  const [tenths, setTenths] = useState(speedSeconds * 10);
  const [timedKey, setTimedKey] = useState(-1);
  if (timedKey !== qi) {
    setTimedKey(qi);
    setTenths(speedSeconds * 10);
  }
  const timed = kind === "speed";
  useEffect(() => {
    if (!timed || answer || done || paused || tenths <= 0) return;
    const id = setTimeout(() => setTenths((n) => n - 1), 100);
    return () => clearTimeout(id);
  }, [timed, answer, done, paused, tenths]);
  const left = Math.ceil(tenths / 10);

  const attemptOf = (a: Answer, k: string): ScoredAttempt => ({
    surface: "card",
    cardTypeKey: k,
    result: a.right ? "correct" : "wrong",
    gradedBy: "teacher",
    timedOut: a.late,
    noPenalty,
  });

  const pick = (opt: string) => {
    if (answer || !rules) return;
    const right = opt === q.answer;
    const late = timed && left <= 0;
    const a: Answer = { picked: opt, right, late, points: 0 };
    a.points = pointsFor(rules, attemptOf(a, kind));
    setAnswers([...answers.slice(0, qi), a]);
    onHalf();
    play(right ? "correct" : "again");
    const full = joined(q.word).join("");
    const name = nameOf(q.answer);
    announce(
      right ? `${t("shapes.right")} ${name}${t("a11y.sep")}${full}` : t("shapes.wrong", { answer: name, word: full }),
    );
  };

  const nextQuestion = () => {
    if (qi + 1 < step.questions.length) {
      setQi(qi + 1);
      return;
    }
    if (!rules) return;
    // The quiz is scored as a reading session is, with each question's own kind, and its points kept as game points.
    const kinds = step.questions.map((_, n) => {
      const k = seed === null ? "normal" : randomKind(seed + step.group, n);
      return k === "speed" && !speedOn ? "normal" : k;
    });
    const summary = summarize(
      rules,
      answers.map((a, n) => attemptOf(a, kinds[n])),
    );
    const me = ensureProfile(device, catalog, t("profile.defaultName"));
    updateProfile(me.id, (p) => {
      const next = addEffort({ ...p, gamePoints: p.gamePoints + summary.score }, { words: answers.length });
      return { ...next, badges: [...new Set([...p.badges, ...earnedBadges(next, catalog.badges)])] };
    });
    play("finish");
    setDone({ score: summary.score, stars: summary.stars, correct: summary.correct });
    onDone();
    announce(
      t("result.say", {
        stars: t("result.stars", { n: t.num(summary.stars) }),
        points: t.num(summary.score),
        correct: t.num(summary.correct),
        total: t.num(answers.length),
      }),
    );
  };

  useShortcuts(answered && !done ? { "book.next": nextQuestion } : {}, keysFree);

  // A new question, and the result, take the focus to their heading: the button pressed is gone by then.
  const shown = useRef({ qi, done });
  useEffect(() => {
    if (shown.current.qi === qi && shown.current.done === done) return;
    shown.current = { qi, done };
    headRef.current?.focus();
  }, [qi, done, headRef]);
  const breakRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (playing) breakRef.current?.focus();
  }, [playing]);

  const score = answers.reduce((n, a) => Math.max(rules?.floor ?? 0, n + a.points), 0);

  if (done) {
    const meta = breakGames.find((g) => g.key === (breakGame ?? breakGames[0]?.key));
    const Break = BREAKS[breakGame ?? breakGames[0]?.key ?? ""];
    return (
      <section className="nb-card nb-shapes-done nb-anim-pop" aria-labelledby="nb-shapes-head" style={pillVars("lime")}>
        {celebrate && <Celebrate burst={step.group + 2000} big />}
        <h2 id="nb-shapes-head" ref={headRef} tabIndex={-1} className="nb-h1">
          {t("shapes.done", { n: t.num(step.group + 1) })}
        </h2>
        <span className="nb-break-stars" role="img" aria-label={t("result.stars", { n: t.num(done.stars) })}>
          {Array.from({ length: 3 }, (_, k) => (
            <Icon key={k} name="star" size={36} tone={k < done.stars ? undefined : "gray"} />
          ))}
        </span>
        <p className="nb-shapes-sum">
          <Tag palette="yellow">
            +{t.num(done.score)} {t("result.points")}
          </Tag>
          <Tag palette="sky">
            {t("shapes.rightOf", { n: t.num(done.correct), total: t.num(step.questions.length) })}
          </Tag>
        </p>
        {playing && Break ? (
          <div
            className="nb-break-embed nb-shapes-break"
            ref={breakRef}
            tabIndex={-1}
            role="group"
            aria-label={t("games.breaks")}
          >
            <Seg
              label={t("games.breaks")}
              value={breakGame ?? breakGames[0]?.key ?? ""}
              onChange={setBreakGame}
              options={breakGames.map((g) => ({ value: g.key, label: g.name }))}
            />
            <Break key={breakGame ?? ""} from={String(page)} embedded />
          </div>
        ) : null}
        {breakHere && !playing && (
          <div className="nb-row nb-center">
            <button type="button" className="nb-btn nb-btn-soft nb-btn-big" onClick={() => setPlaying(true)}>
              <Icon name={meta?.iconKey ?? "grid-3"} size={24} /> {t("result.break")}
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="nb-card nb-shapes-quiz nb-anim-rise" aria-labelledby="nb-shapes-head" data-kind={kind}>
      <div className="nb-bigcard-head">
        <span className="nb-bigcard-count">
          {t("shapes.progress", { n: t.num(qi + 1), total: t.num(step.questions.length) })}
        </span>
        <Tag palette="yellow">
          <Icon name="star" size={18} /> <Num n={score} />
        </Tag>
        <span className="nb-bigcard-kind">
          <KindTag kind={kind} worth={worth} noPenalty={noPenalty}>
            {" "}
            {!answer && <b aria-hidden="true">{t.num(Math.max(0, left))}</b>}
          </KindTag>
        </span>
      </div>
      <h2 id="nb-shapes-head" ref={headRef} tabIndex={-1} className="nb-h2 nb-shapes-ask">
        <span className="nb-sr-only">
          {title}. {t("shapes.progress", { n: t.num(qi + 1), total: t.num(step.questions.length) })}.{" "}
        </span>
        {t("shapes.choose")}
      </h2>
      <p className="nb-shapes-blank" dir="rtl" lang="ar" key={qi}>
        {answer?.right ? (
          <>
            {joined(q.word)[0]}
            <mark className="nb-shapes-mark">{q.word[1]}</mark>
            {joined(q.word)[2]}
          </>
        ) : (
          <>
            {q.blank[0]}
            <span className="nb-shapes-gap">
              <span className="nb-sr-only">{t("shapes.gap")}</span>
            </span>
            {q.blank[1]}
          </>
        )}
      </p>
      <div className="nb-shapes-options" role="group" aria-label={t("shapes.choose")} dir="rtl">
        {q.options.map((o) => {
          const state = answer ? (o === q.answer ? "right" : o === answer.picked ? "wrong" : undefined) : undefined;
          const name = nameOf(o);
          return (
            <button
              key={o}
              type="button"
              className="nb-shapes-option nb-tr-press"
              lang={locale.code}
              aria-label={
                state === "right"
                  ? t("shapes.choiceRight", { name })
                  : state === "wrong"
                    ? t("shapes.choiceWrong", { name })
                    : name
              }
              data-state={state}
              aria-disabled={answer ? true : undefined}
              onClick={() => pick(o)}
            >
              <span lang="ar">{o}</span>
            </button>
          );
        })}
      </div>
      {celebrate && answer?.right && <Celebrate burst={qi + 1 + step.group * 100} />}
      <p className="nb-shapes-feedback" aria-hidden="true">
        {answer &&
          (answer.right
            ? `${t("shapes.right")} ${answer.points > 0 ? `+${t.num(answer.points)}` : ""}`
            : t("shapes.wrongShort", { answer: q.answer }))}
        {answer?.late && answer.right && ` · ${t("cards.lateNote", { n: worth?.lateCorrect ?? worth?.correct ?? 0 })}`}
      </p>
      {answer && (
        <div className="nb-row nb-center">
          <button
            type="button"
            className="nb-btn nb-btn-ok nb-btn-big nb-shapes-go"
            ref={nextRef}
            aria-keyshortcuts={ariaKeys("book.next", dir)}
            onClick={nextQuestion}
          >
            {qi + 1 < step.questions.length ? t("shapes.nextQuestion") : t("shapes.finish")}{" "}
            <Icon name="forward" size={22} />
          </button>
        </div>
      )}
    </section>
  );
}
