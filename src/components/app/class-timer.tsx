"use client";

import { track } from "@/components/app/usage";
import Link from "@/components/app/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { Seg, Stepper } from "@/components/book/controls";
import { Dialog } from "@/components/book/dialog";
import { Icon } from "@/components/book/icon";
import { playCue, sounds } from "@/modules/sound/cues";
import { clock, TIMER_MAX, type TimerView } from "@/modules/teach/timer";
import { opening } from "@/components/app/opening";

type Mode = "alert" | "end";
/** A timer: running until `endAt` (a clock time), or paused with `left` seconds to go. */
type Run = { total: number; mode: Mode; endAt: number | null; left: number; up: boolean };

const RUN_KEY = "nur-albayan.timer.run";
const LAST_KEY = "nur-albayan.timer.last";
/** Where the teacher dragged the running timer, and the countdown's ticking: kept on this device. */
const POS_KEY = "nur-albayan.timer.pos";
const TICK_KEY = "nur-albayan.timer.tick";
type Tick = "none" | "last5" | "every";
type Pos = { x: number; y: number };
/** A dragged timer stays whole on the screen, whatever its size now. */
const clampPos = (p: Pos, el: HTMLElement | null): Pos => {
  const w = el?.offsetWidth ?? 220;
  const h = el?.offsetHeight ?? 56;
  return {
    x: Math.min(Math.max(4, p.x), Math.max(4, window.innerWidth - w - 4)),
    y: Math.min(Math.max(4, p.y), Math.max(4, window.innerHeight - h - 4)),
  };
};

const read = <T,>(store: "local" | "session", key: string): T | null => {
  try {
    const raw = (store === "local" ? window.localStorage : window.sessionStorage).getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};
const write = (store: "local" | "session", key: string, value: unknown) => {
  try {
    const s = store === "local" ? window.localStorage : window.sessionStorage;
    if (value === null) s.removeItem(key);
    else s.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or full storage: the timer still runs for this visit.
  }
};

/** Seconds still to go. */
const leftOf = (r: Run, now: number) => (r.endAt === null ? r.left : Math.max(0, Math.ceil((r.endAt - now) / 1000)));

/**
 * The class timer: a countdown for the whole activity on the cards and games screens, for the teacher's
 * screen (teachers and admins only). The teacher picks a ready-made time or sets minutes and seconds, and
 * chooses what happens at the end: a bell only, or the activity ends (cards show their result; a game is
 * covered by a "time's up" screen). It keeps running from one page to the next, and the last time used is
 * offered again. The admin can switch it off or set its ready-made times for the site; each teacher can do
 * the same for themself (teacher home, "Class timer").
 */
/** A time to set, in minutes and seconds (five at a time): the timer's own and its ready-made times'. */
export function TimeSteppers({
  mins,
  secs,
  onMins,
  onSecs,
}: {
  mins: number;
  secs: number;
  onMins: (n: number) => void;
  onSecs: (n: number) => void;
}) {
  const t = useT();
  return (
    <>
      <Stepper
        label={t("timer.minutes")}
        value={mins}
        min={0}
        max={99}
        format={t.num}
        lessLabel={t("stepper.less")}
        moreLabel={t("stepper.more")}
        onChange={onMins}
      />
      <Stepper
        label={t("timer.seconds")}
        value={secs}
        min={0}
        max={55}
        step={5}
        format={t.num}
        lessLabel={t("stepper.less")}
        moreLabel={t("stepper.more")}
        onChange={onSecs}
      />
    </>
  );
}

export function ClassTimer() {
  const t = useT();
  const { locale } = useApp();
  const path = usePathname();
  const [view, setView] = useState<TimerView | null>(null);
  const [setup, setSetup] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [now, setNow] = useState(0);
  const [cover, setCover] = useState(false);
  const [mins, setMins] = useState(5);
  const [secs, setSecs] = useState(0);
  const [mode, setMode] = useState<Mode>("alert");
  const runRef = useRef(run);
  const [tickMode, setTickMode] = useState<Tick>("last5");
  const tickRef = useRef<Tick>("last5");
  const lastSecond = useRef<number | null>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ dx: number; dy: number; id: number } | null>(null);

  useEffect(() => {
    const load = () =>
      fetch("/api/v1/me/timer", { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<TimerView>) : null))
        .then(setView)
        .catch(() => setView(null));
    // First with the page's opening request; after a change (the teacher's own times), on its own.
    void opening<TimerView>("timer", "/api/v1/me/timer").then(setView);
    window.addEventListener("nb-timer", load);
    return () => window.removeEventListener("nb-timer", load);
  }, []);

  // A timer left running survives a reload; the last time and ending chosen are offered again.
  useEffect(() => {
    const kept = read<Run>("session", RUN_KEY);
    const last = read<{ seconds: number; mode: Mode }>("local", LAST_KEY);
    const tick = read<Tick>("local", TICK_KEY);
    const at = read<Pos>("local", POS_KEY);
    queueMicrotask(() => {
      if (tick === "none" || tick === "every" || tick === "last5") {
        setTickMode(tick);
        tickRef.current = tick;
      }
      if (at && Number.isFinite(at.x) && Number.isFinite(at.y)) setPos(at);
      if (kept) setRun(kept);
      if (last) {
        setMins(Math.floor(last.seconds / 60));
        setSecs(last.seconds % 60);
        setMode(last.mode === "end" ? "end" : "alert");
      }
      setNow(Date.now());
    });
  }, []);

  const save = (r: Run | null) => {
    runRef.current = r;
    setRun(r);
    write("session", RUN_KEY, r);
  };

  // The clock ticks while a timer runs; at zero it rings once and, if asked, ends the activity.
  useEffect(() => {
    runRef.current = run;
    if (!run || run.endAt === null || run.up) return;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      const r = runRef.current;
      if (!r || r.endAt === null || r.up) return;
      const left = leftOf(r, at);
      // The countdown ticks (every second, or its last five) so the class hears the time running out.
      if (left > 0 && left !== lastSecond.current) {
        lastSecond.current = left;
        const how = tickRef.current;
        if (how === "every" || (how === "last5" && left <= 5)) playCue(sounds, "tick", left <= 5 ? 90 : 45);
      }
      if (left > 0) return;
      save({ ...r, endAt: null, left: 0, up: true });
      playCue(sounds, "timeup", 90);
      if (r.mode === "end") {
        // The cards screen ends its challenge itself and says so; any other screen is covered.
        const ev = new CustomEvent("nb-time-up", { cancelable: true });
        if (window.dispatchEvent(ev)) setCover(true);
      }
    };
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [run]);

  useEffect(() => {
    if (!pos) return;
    const fit = () => setPos((p) => (p ? clampPos(p, box.current) : p));
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [pos]);

  const rest = path.replace(new RegExp(`^/${locale.code}`), "");
  const here = rest.startsWith("/cards") || rest.startsWith("/games");
  if (!view?.enabled || !here) return null;

  const start = (seconds: number, how: Mode) => {
    if (seconds <= 0) return;
    track("timer");
    write("local", LAST_KEY, { seconds, mode: how });
    setNow(Date.now());
    save({ total: seconds, mode: how, endAt: Date.now() + seconds * 1000, left: seconds, up: false });
    setSetup(false);
    setCover(false);
  };
  const left = run ? leftOf(run, now) : 0;
  const pause = () => run && save({ ...run, endAt: null, left });
  const resume = () => run && save({ ...run, endAt: Date.now() + run.left * 1000 });
  const more = () =>
    run &&
    save(
      run.endAt === null
        ? { ...run, left: Math.min(TIMER_MAX, run.left + 60), up: false }
        : { ...run, endAt: run.endAt + 60_000 },
    );
  const stop = () => {
    save(null);
    setCover(false);
  };
  const shown = (s: number) => clock(s, t.num);
  const place = (p: Pos) => {
    const at = clampPos(p, box.current);
    setPos(at);
    write("local", POS_KEY, at);
  };
  const setTick = (v: Tick) => {
    setTickMode(v);
    tickRef.current = v;
    write("local", TICK_KEY, v);
  };
  // The timer is dragged by its face (not its buttons) with a mouse, a pen or a finger.
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button") || !box.current) return;
    const r = box.current.getBoundingClientRect();
    drag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId };
    box.current.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    setPos(clampPos({ x: e.clientX - d.dx, y: e.clientY - d.dy }, box.current));
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    drag.current = null;
    if (pos) write("local", POS_KEY, pos);
  };
  // The keyboard moves it too: its handle takes the arrow keys (Shift for long steps) and Home puts it back.
  const onKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 80 : 20;
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const from = pos ?? { x: r.left, y: r.top };
    const moves: Record<string, Pos> = {
      ArrowLeft: { x: from.x - step, y: from.y },
      ArrowRight: { x: from.x + step, y: from.y },
      ArrowUp: { x: from.x, y: from.y - step },
      ArrowDown: { x: from.x, y: from.y + step },
    };
    if (e.key === "Home") {
      e.preventDefault();
      setPos(null);
      write("local", POS_KEY, null);
    } else if (moves[e.key]) {
      e.preventDefault();
      place(moves[e.key]);
    }
  };

  return (
    <>
      {!run && (
        <button
          type="button"
          className="nb-timer-open nb-tr-press"
          title={t("timer.title")}
          aria-label={t("timer.title")}
          onClick={() => setSetup(true)}
        >
          <Icon name="timer" size={26} />
        </button>
      )}

      {run && (
        <div
          ref={box}
          className="nb-timer"
          role="timer"
          aria-label={t("timer.title")}
          data-state={run.up ? "up" : left <= 10 ? "end" : run.endAt === null ? "paused" : undefined}
          data-moved={pos ? "" : undefined}
          // Physical sides only: in a right-to-left page "inline end" is the left, and would undo `left`.
          style={pos ? { left: pos.x, top: pos.y, right: "auto", bottom: "auto" } : undefined}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <button
            type="button"
            className="nb-timer-btn nb-timer-grip"
            title={t("timer.move")}
            aria-label={t("timer.moveHow")}
            onKeyDown={onKey}
            onDoubleClick={() => {
              setPos(null);
              write("local", POS_KEY, null);
            }}
          >
            <Icon name="timer" size={26} />
          </button>
          <span className="nb-timer-time" dir="ltr">
            {shown(left)}
          </span>
          {run.up ? (
            <b className="nb-timer-up" role="status">
              {t("timer.up")}
            </b>
          ) : run.endAt === null ? (
            <button
              type="button"
              className="nb-timer-btn"
              title={t("timer.resume")}
              aria-label={t("timer.resume")}
              onClick={resume}
            >
              <Icon name="play" size={22} />
            </button>
          ) : (
            <button
              type="button"
              className="nb-timer-btn"
              title={t("timer.pause")}
              aria-label={t("timer.pause")}
              onClick={pause}
            >
              <Icon name="pause" size={22} />
            </button>
          )}
          {!run.up && (
            <button type="button" className="nb-timer-btn nb-timer-more" title={t("timer.more")} onClick={more}>
              {t("timer.plusMinute")}
            </button>
          )}
          {run.up && (
            <button
              type="button"
              className="nb-timer-btn"
              title={t("timer.again")}
              aria-label={t("timer.again")}
              onClick={() => start(run.total, run.mode)}
            >
              <Icon name="undo" size={22} />
            </button>
          )}
          <button
            type="button"
            className="nb-timer-btn"
            title={t("timer.stop")}
            aria-label={t("timer.stop")}
            onClick={stop}
          >
            <Icon name="stop" size={22} />
          </button>
        </div>
      )}

      {cover && (
        <div className="nb-timer-cover" role="alertdialog" aria-labelledby="nb-timer-cover-title">
          <div className="nb-card nb-timer-cover-card nb-anim-pop">
            <Icon name="timer" size={56} />
            <h2 id="nb-timer-cover-title" className="nb-h1 nb-m0">
              {t("timer.up")}
            </h2>
            <div className="nb-row nb-row-btns">
              <Link href={t.href("/games")} className="nb-btn nb-btn-ok" onClick={stop}>
                {t("timer.backToGames")}
              </Link>
              <button type="button" className="nb-btn nb-btn-soft" onClick={() => setCover(false)}>
                {t("timer.keepPlaying")}
              </button>
            </div>
          </div>
        </div>
      )}

      {setup && (
        <Dialog
          title={t("timer.title")}
          icon="timer"
          onClose={() => setSetup(false)}
          actions={
            <>
              <button
                type="button"
                className="nb-btn nb-btn-ok"
                disabled={mins * 60 + secs <= 0}
                onClick={() => start(mins * 60 + secs, mode)}
              >
                <Icon name="play" size={22} /> {t("timer.start")}
              </button>
              <button type="button" className="nb-btn nb-btn-soft" onClick={() => setSetup(false)}>
                {t("timer.cancel")}
              </button>
            </>
          }
        >
          <div className="nb-stack">
            <div className="nb-timer-presets" role="group" aria-label={t("timer.presets")}>
              {view.presets.map((p) => (
                <button
                  key={p}
                  type="button"
                  className="nb-btn nb-btn-soft nb-timer-preset"
                  aria-pressed={mins * 60 + secs === p}
                  onClick={() => {
                    setMins(Math.floor(p / 60));
                    setSecs(p % 60);
                  }}
                >
                  <span dir="ltr">{shown(p)}</span>
                </button>
              ))}
            </div>
            <TimeSteppers mins={mins} secs={secs} onMins={setMins} onSecs={setSecs} />
            <div className="nb-stack-sm">
              <span className="nb-label">{t("timer.atEnd")}</span>
              <Seg
                label={t("timer.atEnd")}
                value={mode}
                onChange={setMode}
                wide
                options={[
                  { value: "alert", label: t("timer.endAlert") },
                  { value: "end", label: t("timer.endActivity") },
                ]}
              />
            </div>
            <div className="nb-stack-sm">
              <span className="nb-label">{t("timer.tick")}</span>
              <Seg
                label={t("timer.tick")}
                value={tickMode}
                onChange={setTick}
                wide
                options={[
                  { value: "none", label: t("timer.tickNone") },
                  { value: "last5", label: t("timer.tickLast5") },
                  { value: "every", label: t("timer.tickEvery") },
                ]}
              />
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
