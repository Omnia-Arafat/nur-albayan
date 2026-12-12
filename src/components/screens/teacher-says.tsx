"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";

import { announce } from "@/components/app/announce";
import { useT } from "@/components/app/app-data";
import { useDir, useGradeKeys, GradePair } from "@/components/app/keys";
import { useSetting, useSound } from "@/components/app/sound";
import { useToolUse } from "@/components/app/usage";
import { Icon } from "@/components/book/icon";
import { Num } from "@/components/book/parts";
import { ariaKeys } from "@/modules/keyboard/keys";
import { clock } from "@/modules/teach/timer";

import { Frame } from "./break-games";

/** The shortest and longest round a teacher may set (games.teacherSaysSeconds), in seconds. */
const MIN_S = 30;
const MAX_S = 300;
/** How often the clock is redrawn. */
const TICK_MS = 250;

/**
 * Teacher Says: a movement break with no screen content to follow. The teacher calls actions aloud ("Teacher says:
 * clap your hands"); the child moves only when the call starts with "Teacher says". The teacher presses Correct (1)
 * when the child got it right, for a point, or Caught (2) when the child moved without "Teacher says". The round
 * lasts the time set in the teacher's settings; the score is said at the end. No music: a tone for each mark.
 */
export function TeacherSays({ from, embedded }: { from: string; embedded?: boolean }) {
  useToolUse("game.teacherSays");
  const t = useT();
  const dir = useDir();
  const sound = useSound();
  const seconds = Math.min(
    MAX_S,
    Math.max(MIN_S, Math.round(Number(useSetting("games.teacherSaysSeconds", 120)) || 120)),
  );
  const [stage, setStage] = useState<"start" | "play" | "end">("start");
  // Time left while paused, or the moment the round ends while it runs.
  const [endAt, setEndAt] = useState(0);
  const [pausedLeft, setPausedLeft] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [right, setRight] = useState(0);
  const [caught, setCaught] = useState(0);
  const said = useRef({ minute: false, ten: false });
  const startBtn = useRef<HTMLButtonElement>(null);
  const rightBtn = useRef<HTMLButtonElement>(null);
  const againBtn = useRef<HTMLButtonElement>(null);

  const left = stage !== "play" ? 0 : (pausedLeft ?? Math.max(0, endAt - now));
  const leftS = Math.ceil(left / 1000);
  const shown = (s: number) => clock(s, t.num);
  const inWords = (s: number) => t("teacherSays.seconds", { n: t.num(s) });

  const start = () => {
    const at = Date.now();
    setRight(0);
    setCaught(0);
    setPausedLeft(null);
    setNow(at);
    setEndAt(at + seconds * 1000);
    said.current = { minute: seconds <= 60, ten: seconds <= 10 };
    setStage("play");
    sound("tap");
    announce(t("teacherSays.started", { time: inWords(seconds) }));
    requestAnimationFrame(() => rightBtn.current?.focus());
  };
  const end = () => {
    setStage("end");
    sound("finish");
    announce(t("teacherSays.ended", { n: t.num(right), k: t.num(caught) }));
    requestAnimationFrame(() => againBtn.current?.focus());
  };
  const finish = useEffectEvent(end);
  // The clock: redrawn a few times a second; it speaks at one minute and at ten seconds left, and ends the round.
  const tick = useEffectEvent(() => {
    const at = Date.now();
    setNow(at);
    const ms = endAt - at;
    if (ms <= 0) return finish();
    if (!said.current.minute && ms <= 60_000) {
      said.current.minute = true;
      announce(t("teacherSays.minuteLeft"));
    }
    if (!said.current.ten && ms <= 10_000) {
      said.current.ten = true;
      announce(t("teacherSays.tenLeft"));
    }
  });
  const running = stage === "play" && pausedLeft === null;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, [running]);
  useEffect(() => startBtn.current?.focus(), []);

  const mark = (ok: boolean) => {
    if (!running) return;
    if (ok) {
      setRight(right + 1);
      sound("correct");
      announce(t("teacherSays.rightSaid", { n: t.num(right + 1) }));
    } else {
      setCaught(caught + 1);
      sound("again");
      announce(t("teacherSays.caughtSaid"));
    }
  };
  useGradeKeys(running ? () => mark(true) : undefined, running ? () => mark(false) : undefined);
  const pause = () => {
    if (pausedLeft === null) {
      setPausedLeft(Math.max(0, endAt - Date.now()));
      announce(t("teacherSays.paused"));
    } else {
      const at = Date.now();
      setNow(at);
      setEndAt(at + pausedLeft);
      setPausedLeft(null);
      announce(t("teacherSays.resumed", { time: inWords(Math.ceil(pausedLeft / 1000)) }));
    }
  };

  return (
    <Frame embedded={embedded} gameKey="teacherSays" from={from}>
      <section className="nb-card nb-anim-rise nb-break-card nb-says">
        {stage === "start" && (
          <>
            <p className="nb-m0 nb-center nb-says-rule">{t("teacherSays.rule")}</p>
            <p className="nb-m0 nb-center nb-muted">{t("teacherSays.howTo")}</p>
            <p className="nb-m0 nb-center nb-muted">{t("teacherSays.length", { time: inWords(seconds) })}</p>
            <button ref={startBtn} type="button" className="nb-btn nb-btn-ok nb-btn-big nb-self-center" onClick={start}>
              <Icon name="play" /> {t("teacherSays.start")}
            </button>
          </>
        )}
        {stage === "play" && (
          <>
            <div
              className={`nb-says-clock${leftS <= 10 ? " nb-says-clock-end" : ""}`}
              role="timer"
              aria-label={t("teacherSays.timeLeft", { time: inWords(leftS) })}
            >
              <Icon name="timer" size={36} /> <b aria-hidden="true">{shown(leftS)}</b>
            </div>
            <div className="nb-versus" aria-hidden="true">
              <span className="nb-break-side on">
                <Icon name="check" size={22} /> {t("teacherSays.score")} <Num n={right} />
              </span>
              <span className="nb-break-side">
                <Icon name="hand" size={22} /> {t("teacherSays.caughtCount")} <Num n={caught} />
              </span>
            </div>
            <p className="nb-sr-only">{t("teacherSays.tally", { n: t.num(right), k: t.num(caught) })}</p>
            <div className="nb-row nb-center nb-wrap">
              <GradePair
                right={
                  <button
                    ref={rightBtn}
                    type="button"
                    className="nb-btn nb-btn-ok nb-btn-big"
                    aria-keyshortcuts={ariaKeys("grade.right", dir)}
                    aria-disabled={!running || undefined}
                    onClick={() => mark(true)}
                  >
                    <Icon name="check" size={26} colours={{ fill: "color.surface", line: "color.surface" }} />{" "}
                    {t("teacherSays.right")}
                  </button>
                }
                wrong={
                  <button
                    type="button"
                    className="nb-btn nb-btn-again nb-btn-big"
                    aria-keyshortcuts={ariaKeys("grade.wrong", dir)}
                    aria-disabled={!running || undefined}
                    onClick={() => mark(false)}
                  >
                    {t("teacherSays.caught")}
                  </button>
                }
              />
            </div>
            <div className="nb-row nb-center nb-wrap">
              <button type="button" className="nb-btn nb-btn-soft" onClick={pause}>
                <Icon name={pausedLeft === null ? "pause" : "play"} />{" "}
                {pausedLeft === null ? t("teacherSays.pause") : t("teacherSays.resume")}
              </button>
              <button type="button" className="nb-btn nb-btn-soft" onClick={end}>
                <Icon name="stop" /> {t("teacherSays.stop")}
              </button>
            </div>
          </>
        )}
        {stage === "end" && (
          <>
            <p className="nb-m0 nb-center nb-break-text nb-anim-pop">
              <Icon name="crown" size={28} /> <b>{t("teacherSays.ended", { n: t.num(right), k: t.num(caught) })}</b>
            </p>
            <button ref={againBtn} type="button" className="nb-btn nb-btn-ok nb-btn-big nb-self-center" onClick={start}>
              {t("teacherSays.again")}
            </button>
          </>
        )}
      </section>
    </Frame>
  );
}
