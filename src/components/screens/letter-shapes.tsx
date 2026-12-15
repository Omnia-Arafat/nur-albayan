"use client";

import { useToolUse } from "@/components/app/usage";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { announce } from "@/components/app/announce";
import { useApp, useT } from "@/components/app/app-data";
import { ensureProfile } from "@/components/app/profiles";
import { useGames } from "@/components/app/games";
import { useScoring, useSetting, useSound } from "@/components/app/sound";
import { Celebrate } from "@/components/book/celebrate";
import { Dropdown, Seg } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { Num, Tag } from "@/components/book/parts";
import { pillVars } from "@/components/book/word";
import { PLAYABLE } from "@/modules/games/screens";
import { addEffort, earnedBadges } from "@/modules/progress/local";
import { updateProfile, useDevice } from "@/modules/progress/store";
import { pointsFor, summarize, type ScoredAttempt } from "@/modules/scoring/engine";
import { POSITIONS, type Question, type Step, breakQuizzes, joined, shapes, stepsOf } from "@/modules/shapes/shapes";

import { BREAKS, randomKind } from "./card-session";
import { StageBar, useStageFocus } from "./stage";

const STEPS = stepsOf(shapes.letters, shapes.groupSize);
const QUIZZES = STEPS.filter((s) => s.kind === "quiz").length;
const PALETTE = { start: "lime", middle: "yellow", end: "pink" } as const;

const noSubscribe = () => () => {};
const browserDraw = () => Math.floor(Math.random() * 1e6);
const serverDraw = () => null;
let seedNow = 0;
const readSeed = () => (seedNow ||= browserDraw());

/**
 * Letter shapes, the original site's special page 6: every letter at the start, middle and end of a word with
 * an example, a quiz on the shapes after each group of letters (the site's card kinds and points), and the
 * site's game breaks between the quizzes.
 */
export function LetterShapes({ page }: { page: number }) {
  useToolUse("shapes");
  const t = useT();
  const [at, setAt] = useState(0);
  const step = STEPS[at];
  const head = useRef<HTMLHeadingElement>(null);
  useStageFocus();
  const go = (n: number) => setAt(Math.min(Math.max(n, 0), STEPS.length - 1));
  const label = (s: Step) =>
    s.kind === "letter"
      ? t("shapes.letter", { letter: s.letter.letter })
      : t("shapes.quiz", { n: t.num(s.group + 1), from: s.from, to: s.to });

  // A new step takes the focus to its heading, so a screen reader starts reading there.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    head.current?.focus();
  }, [at]);

  return (
    <main className="nb-page nb-lesson nb-focus nb-cards-lesson nb-shapes">
      {/* The lesson's stage: back to the page's menu, the steps in the bar's menu, and where the reader is. */}
      <StageBar
        back={{ label: t("cards.backToMenu"), href: t.href(`/cards/${page}`) }}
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
      <nav className="nb-shapes-bar" aria-label={t("shapes.title")}>
        <button type="button" className="nb-btn nb-btn-soft nb-w-auto" disabled={at === 0} onClick={() => go(at - 1)}>
          <Icon name="back" size={20} /> {t("shapes.prev")}
        </button>
        <span className="nb-muted">{t("shapes.stepOf", { n: t.num(at + 1), total: t.num(STEPS.length) })}</span>
        <button
          type="button"
          className="nb-btn nb-btn-soft nb-w-auto"
          disabled={at === STEPS.length - 1}
          onClick={() => go(at + 1)}
        >
          {t("shapes.next")} <Icon name="forward" size={20} />
        </button>
      </nav>

      {step.kind === "letter" ? (
        <section className="nb-shapes-letter nb-anim-rise" key={at} aria-labelledby="nb-shapes-head">
          <h2 id="nb-shapes-head" ref={head} tabIndex={-1} className="nb-sr-only">
            {label(step)}
          </h2>
          <div className="nb-shapes-cols" dir="rtl" lang="ar">
            {POSITIONS.map((p) => {
              const d = step.letter[p];
              return (
                <article key={p} className="nb-card nb-shapes-col" style={pillVars(PALETTE[p])}>
                  <Tag palette={PALETTE[p]}>{t(`shapes.${p}`)}</Tag>
                  <p
                    className="nb-shapes-big"
                    aria-label={t("shapes.shapesOf", { list: d.shapes.join(t("a11y.sep")) })}
                  >
                    {d.shapes.join("  ")}
                  </p>
                  <hr className="nb-shapes-line" />
                  <p className="nb-shapes-word">
                    {joined(d.word)[0]}
                    <mark className="nb-shapes-mark">{d.word[1]}</mark>
                    {joined(d.word)[2]}
                  </p>
                </article>
              );
            })}
          </div>
          <div className="nb-row nb-center">
            <button type="button" className="nb-btn nb-btn-ok nb-btn-big" onClick={() => go(at + 1)}>
              {STEPS[at + 1]?.kind === "quiz" ? t("shapes.toQuiz") : t("shapes.next")} <Icon name="forward" size={22} />
            </button>
          </div>
        </section>
      ) : (
        <Quiz
          key={at}
          step={step}
          headRef={head}
          title={label(step)}
          page={page}
          last={at === STEPS.length - 1}
          onContinue={() => go(at + 1)}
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
  last,
  onContinue,
}: {
  step: Extract<Step, { kind: "quiz" }>;
  headRef: React.RefObject<HTMLHeadingElement | null>;
  title: string;
  page: number;
  last: boolean;
  onContinue: () => void;
}) {
  const { catalog } = useApp();
  const t = useT();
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
    if (!timed || answer || done || tenths <= 0) return;
    const id = setTimeout(() => setTenths((n) => n - 1), 100);
    return () => clearTimeout(id);
  }, [timed, answer, done, tenths]);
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
    play(right ? "correct" : "again");
    const full = joined(q.word).join("");
    announce(right ? `${t("shapes.right")} ${full}` : t("shapes.wrong", { answer: q.answer, word: full }));
  };

  const nextQuestion = () => {
    if (qi + 1 < step.questions.length) {
      setQi(qi + 1);
      headRef.current?.focus();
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
    announce(
      t("result.say", {
        stars: t("result.stars", { n: t.num(summary.stars) }),
        points: t.num(summary.score),
        correct: t.num(summary.correct),
        total: t.num(answers.length),
      }),
    );
    headRef.current?.focus();
  };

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
          <div className="nb-break-embed nb-shapes-break">
            <Seg
              label={t("games.breaks")}
              value={breakGame ?? breakGames[0]?.key ?? ""}
              onChange={setBreakGame}
              options={breakGames.map((g) => ({ value: g.key, label: g.name }))}
            />
            <Break key={breakGame ?? ""} from={String(page)} embedded />
          </div>
        ) : null}
        <div className="nb-row nb-row-btns nb-center">
          {breakHere && !playing && (
            <button type="button" className="nb-btn nb-btn-soft nb-btn-big" onClick={() => setPlaying(true)}>
              <Icon name={meta?.iconKey ?? "grid-3"} size={24} /> {t("result.break")}
            </button>
          )}
          {last ? (
            <Link href={t.href(`/cards/${page}`)} className="nb-btn nb-btn-ok nb-btn-big">
              {t("lesson.pageTag", { page: t.num(page) })} <Icon name="forward" size={22} />
            </Link>
          ) : (
            <button type="button" className="nb-btn nb-btn-ok nb-btn-big" onClick={onContinue}>
              {t("shapes.next")} <Icon name="forward" size={22} />
            </button>
          )}
        </div>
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
          {kind === "speed" && (
            <Tag palette="sky">
              <Icon name="timer" size={18} tone="sky" /> {t("cards.kind.speed")}{" "}
              {!answer && <b aria-hidden="true">{t.num(Math.max(0, left))}</b>}
            </Tag>
          )}
          {kind === "golden" && (
            <Tag palette="yellow">
              <Icon name="star" size={18} /> {t("cards.kind.golden", { n: worth?.correct ?? 0 })}
            </Tag>
          )}
          {kind === "danger" && (
            <Tag palette="salmon">
              <Icon name="warning" size={18} tone="salmon" />{" "}
              {noPenalty ? t("cards.kind.dangerSoft") : t("cards.kind.danger", { n: Math.abs(worth?.wrong ?? 0) })}
            </Tag>
          )}
        </span>
      </div>
      <h2 id="nb-shapes-head" ref={headRef} tabIndex={-1} className="nb-h2 nb-shapes-ask">
        <span className="nb-sr-only">{title}. </span>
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
      <div className="nb-shapes-options" role="group" aria-label={t("shapes.choose")} dir="rtl" lang="ar">
        {q.options.map((o) => (
          <button
            key={o}
            type="button"
            className="nb-shapes-option nb-tr-press"
            data-state={answer ? (o === q.answer ? "right" : o === answer.picked ? "wrong" : undefined) : undefined}
            aria-disabled={answer ? true : undefined}
            onClick={() => pick(o)}
          >
            {o}
          </button>
        ))}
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
          <button type="button" className="nb-btn nb-btn-ok nb-btn-big" ref={nextRef} onClick={nextQuestion}>
            {qi + 1 < step.questions.length ? t("shapes.nextQuestion") : t("shapes.finish")}{" "}
            <Icon name="forward" size={22} />
          </button>
        </div>
      )}
    </section>
  );
}
