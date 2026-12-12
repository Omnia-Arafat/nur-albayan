"use client";

import { track } from "@/components/app/usage";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { opening } from "@/components/app/opening";
import { useSound } from "@/components/app/sound";
import { Seg, Stepper } from "@/components/book/controls";
import { Dialog } from "@/components/book/dialog";
import { Icon } from "@/components/book/icon";
import { playCue, sounds } from "@/modules/sound/cues";
import { clock, TIMER_MAX, type TimerView } from "@/modules/teach/timer";

type Mode = "alert" | "end";
/** A timer: running until `endAt` (a clock time), or paused with `left` seconds to go. */
type Run = { total: number; mode: Mode; endAt: number | null; left: number; up: boolean };
type Pos = { x: number; y: number };

const RUN_KEY = "nur-albayan.timer.run";
const LAST_KEY = "nur-albayan.timer.last";
const POS_KEY = "nur-albayan.timer.pos";
const EDGE_GAP = 8;
/** Play a gentle countdown tick on each of the final N seconds. */
const TICK_LAST_SECONDS = 5;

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

/** Keeps a dragged timer fully inside the visible viewport. */
function clampPos(x: number, y: number, el: HTMLElement | null): Pos {
  const w = el?.offsetWidth ?? 260;
  const h = el?.offsetHeight ?? 54;
  return {
    x: Math.round(Math.min(Math.max(EDGE_GAP, x), Math.max(EDGE_GAP, window.innerWidth - w - EDGE_GAP))),
    y: Math.round(Math.min(Math.max(EDGE_GAP, y), Math.max(EDGE_GAP, window.innerHeight - h - EDGE_GAP))),
  };
}

/**
 * The class timer: a countdown for the whole activity on the cards and games screens, for the teacher's
 * screen (teachers and admins only). The teacher picks a ready-made time or sets minutes and seconds, and
 * chooses what happens at the end: a bell only, or the activity ends (cards show their result; a game is
 * covered by a "time's up" screen). It keeps running from one page to the next, can be dragged anywhere
 * on the screen (double-click to snap back), and ticks softly during the final five seconds.
 */
export function ClassTimer() {
  const t = useT();
  const { locale } = useApp();
  const path = usePathname();
  const play = useSound();
  const playRef = useRef(play);
  useEffect(() => {
    playRef.current = play;
  }, [play]);

  const [view, setView] = useState<TimerView | null>(null);
  const [setup, setSetup] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [now, setNow] = useState(0);
  const [cover, setCover] = useState(false);
  const [mins, setMins] = useState(5);
  const [secs, setSecs] = useState(0);
  const [mode, setMode] = useState<Mode>("alert");
  const [pos, setPos] = useState<Pos | null>(null);
  const [dragging, setDragging] = useState(false);
  const runRef = useRef(run);
  const lastTickRef = useRef<number | null>(null);
  const timerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    sx: number;
    sy: number;
    ox: number;
    oy: number;
    moved: boolean;
    next: Pos | null;
  } | null>(null);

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

  // A timer left running survives a reload; the last time, ending and dragged spot are offered again.
  useEffect(() => {
    const kept = read<Run>("session", RUN_KEY);
    const last = read<{ seconds: number; mode: Mode }>("local", LAST_KEY);
    const savedPos = read<Pos>("local", POS_KEY);
    queueMicrotask(() => {
      if (kept) setRun(kept);
      if (last) {
        setMins(Math.floor(last.seconds / 60));
        setSecs(last.seconds % 60);
        setMode(last.mode === "end" ? "end" : "alert");
      }
      if (savedPos && typeof savedPos.x === "number" && typeof savedPos.y === "number") {
        setPos(clampPos(savedPos.x, savedPos.y, timerRef.current));
      }
      setNow(Date.now());
    });
  }, []);

  // Keep a custom-placed timer inside the viewport if the window resizes or rotates.
  const hasPos = pos !== null;
  useEffect(() => {
    if (!hasPos) return;
    const onResize = () => setPos((p) => (p ? clampPos(p.x, p.y, timerRef.current) : null));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [hasPos]);

  const save = (r: Run | null) => {
    runRef.current = r;
    setRun(r);
    write("session", RUN_KEY, r);
  };

  // The clock ticks while a timer runs; final five seconds give a gentle tick; at zero it rings once.
  useEffect(() => {
    runRef.current = run;
    if (!run || run.endAt === null || run.up) return;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      const r = runRef.current;
      if (!r || r.endAt === null || r.up) return;
      const rem = leftOf(r, at);
      if (rem > TICK_LAST_SECONDS) {
        lastTickRef.current = null;
        return;
      }
      if (rem > 0) {
        if (lastTickRef.current !== rem) {
          lastTickRef.current = rem;
          playRef.current("tick");
        }
        return;
      }
      lastTickRef.current = null;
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

  const rest = path.replace(new RegExp(`^/${locale.code}`), "");
  const here = rest.startsWith("/cards") || rest.startsWith("/games");
  if (!view?.enabled || !here) return null;

  const start = (seconds: number, how: Mode) => {
    if (seconds <= 0) return;
    track("timer");
    lastTickRef.current = null;
    write("local", LAST_KEY, { seconds, mode: how });
    setNow(Date.now());
    save({ total: seconds, mode: how, endAt: Date.now() + seconds * 1000, left: seconds, up: false });
    setSetup(false);
    setCover(false);
  };
  const left = run ? leftOf(run, now) : 0;
  const pause = () => run && save({ ...run, endAt: null, left });
  const resume = () => run && save({ ...run, endAt: Date.now() + run.left * 1000 });
  const more = () => {
    if (!run) return;
    lastTickRef.current = null;
    save(
      run.endAt === null
        ? { ...run, left: Math.min(TIMER_MAX, run.left + 60), up: false }
        : { ...run, endAt: run.endAt + 60_000 },
    );
  };
  const stop = () => {
    lastTickRef.current = null;
    save(null);
    setCover(false);
  };
  const shown = (s: number) => clock(s, t.num);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current = {
      pointerId: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      ox: rect.left,
      oy: rect.top,
      moved: false,
      next: null,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    setDragging(true);
    const next = clampPos(d.ox + dx, d.oy + dy, timerRef.current);
    d.next = next;
    setPos(next);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    if (d.moved && d.next) write("local", POS_KEY, d.next);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const resetPos = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    setPos(null);
    write("local", POS_KEY, null);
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
          ref={timerRef}
          className="nb-timer"
          role="timer"
          aria-label={t("timer.title")}
          title={t("timer.drag")}
          data-state={run.up ? "up" : left <= 10 ? "end" : run.endAt === null ? "paused" : undefined}
          data-dragged={pos ? "" : undefined}
          data-dragging={dragging ? "" : undefined}
          style={pos ? { left: pos.x, top: pos.y } : undefined}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onDoubleClick={resetPos}
        >
          <span className="nb-timer-grip" aria-hidden="true" />
          <Icon name="timer" size={26} />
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
            <Stepper
              label={t("timer.minutes")}
              value={mins}
              min={0}
              max={99}
              format={t.num}
              lessLabel={t("stepper.less")}
              moreLabel={t("stepper.more")}
              onChange={setMins}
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
              onChange={setSecs}
            />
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
          </div>
        </Dialog>
      )}
    </>
  );
}
