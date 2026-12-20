"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { useT } from "@/components/app/app-data";
import { announce } from "@/components/app/announce";
import { lessMotion } from "@/components/app/less-motion";
import { track } from "@/components/app/usage";
import { Icon } from "@/components/book/icon";
import { useStaffViewer } from "@/components/staff/reader-chip";
import { TOURS, type TourId } from "@/modules/onboarding/tours";

/**
 * The teacher's guided tours: a short welcome the first time, then three or four points the first time each main
 * screen opens. A step points at an element (most are marked data-tour="…"), or stands in the middle when that is not on the
 * screen. A click elsewhere puts the tour aside: a button brings it back now, and the next visit opens it where it
 * stopped. "Skip" ends it for good; the settings can play every tour again. Only staff see tours.
 */

/**
 * One step: the element it points at (a CSS selector; the first one shown on screen), and its texts under
 * tour.<id>.<n>.title and .body (a body's further lines are a list).
 */
export type TourStep = { target?: string };

/** The selector of an element marked data-tour="name". */
export const mark = (name: string) => `[data-tour="${name}"]`;

const KEY = "nb-tour:";
/** The checklist on the dashboard ("Start here"): what was done, kept on this device (see useStartHere). */
export const START_KEY = "nb-start:";

function read(id: TourId): string | null {
  try {
    return window.localStorage.getItem(KEY + id);
  } catch {
    return null;
  }
}
function write(id: TourId, value: string) {
  try {
    window.localStorage.setItem(KEY + id, value);
  } catch {
    /* A device that keeps nothing shows the tour again next time. */
  }
}
const finished = (v: string | null) => v === "done" || v === "skip";

/** Plays every tour again (and brings the "Start here" list back): the settings' button. */
export function replayTours() {
  try {
    for (const id of TOURS) window.localStorage.removeItem(KEY + id);
    window.localStorage.removeItem(`${START_KEY}hidden`);
  } catch {
    /* nothing kept, nothing to clear */
  }
}

/** Marks one of the "Start here" steps done on this device (a game tried, the tools opened, a homework sent). */
export function markStart(step: "game" | "tools" | "homework") {
  try {
    window.localStorage.setItem(START_KEY + step, "1");
  } catch {
    /* not kept */
  }
}

// One tour at a time on a screen: a second waits until the first is closed or put aside. And one resume button: a
// tour put aside after another takes its place (the other reopens on the next visit).
let owner: TourId | null = null;
let parked: TourId | null = null;
const listeners = new Set<() => void>();
function setOwner(id: TourId | null) {
  owner = id;
  for (const l of listeners) l();
}
function setParked(id: TourId | null) {
  parked = id;
  for (const l of listeners) l();
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Screens narrower than this show a step as a sheet at the foot of the screen. */
const SHEET_BELOW = 720;
const GAP = 14;

type Place = { mode: "sheet" | "sheet-top" | "center" } | { mode: "near"; top: number; left: number };

function shown(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
}

function findTarget(selector?: string): HTMLElement | null {
  if (!selector) return null;
  return [...document.querySelectorAll(selector)].find(shown) ?? null;
}

/**
 * A tour. `ready`: the screen is drawn and the tour may start (a tour that needs data waits for it). Tours other
 * than the welcome start only on a screen opened after the welcome was finished, so a teacher is never given two in
 * a row.
 */
export function Tour({ id, steps, ready = true }: { id: TourId; steps: TourStep[]; ready?: boolean }) {
  const t = useT();
  const staff = useStaffViewer();
  const current = useSyncExternalStore(
    subscribe,
    () => owner,
    () => null,
  );
  const parkedNow = useSyncExternalStore(
    subscribe,
    () => parked,
    () => null,
  );
  const [step, setStep] = useState<number | null>(null);
  const [paused, setPaused] = useState<number | null>(null);
  const [place, setPlace] = useState<Place>({ mode: "center" });
  const card = useRef<HTMLDivElement>(null);
  const nextBtn = useRef<HTMLButtonElement>(null);
  // The first step shown takes the focus on the card (which names the tour); later steps keep it on "Next".
  const opened = useRef(false);
  const before = useRef<HTMLElement | null>(null);
  // Read once when the screen opens: whether this tour is due here at all.
  const due = useRef<number | null | undefined>(undefined);
  const uid = useId();
  const total = steps.length;

  /** Back to where the teacher was before the tour, or to the page if that is gone. */
  function giveBack() {
    const el = before.current?.isConnected ? before.current : document.querySelector<HTMLElement>("main h1, main");
    el?.focus?.({ preventScroll: true });
  }
  function close(how: "done" | "skip") {
    write(id, how);
    track(`tour.${id}.${how}`);
    setStep(null);
    setPaused(null);
    setOwner(null);
    if (parked === id) setParked(null);
    opened.current = false;
    giveBack();
    if (how === "skip") announce(t("tour.skipped"));
  }
  function pause(giveFocus: boolean) {
    if (step === null) return;
    write(id, String(step));
    setPaused(step);
    setStep(null);
    setOwner(null);
    setParked(id);
    opened.current = false;
    announce(t("tour.pausedSay"));
    if (giveFocus) giveBack();
  }
  function go(n: number) {
    write(id, String(n));
    setStep(n);
  }

  useEffect(() => {
    if (due.current !== undefined || !staff || !ready) return;
    const mine = read(id);
    const welcomed = id === "welcome" || finished(read("welcome"));
    due.current = !welcomed || finished(mine) ? null : Math.min(Number(mine) || 0, total - 1);
  }, [staff, ready, id, total]);

  // Opens when due and no other tour is showing; waits otherwise.
  useEffect(() => {
    if (step !== null || paused !== null || due.current == null || (current && current !== id)) return;
    const at = due.current;
    // After the screen settles (fonts, a list that grows), so the step points at the right place. If the screen
    // changes before then, the tour stays due and the wait starts again.
    const wait = window.setTimeout(() => {
      if (owner && owner !== id) return;
      due.current = null;
      before.current = document.activeElement as HTMLElement | null;
      setOwner(id);
      setStep(at);
    }, 500);
    return () => window.clearTimeout(wait);
  }, [current, id, step, paused, staff, ready]);

  // Leaving the screen with the tour open: it opens at the same step next time.
  useEffect(
    () => () => {
      if (owner === id) setOwner(null);
    },
    [id],
  );

  const target = step === null ? undefined : steps[step]?.target;

  // Points at the step's element: marks it, brings it into view, and sets the card beside it.
  useLayoutEffect(() => {
    if (step === null) return;
    const el = findTarget(target);
    el?.classList.add("nb-tour-target");
    if (el) {
      const r = el.getBoundingClientRect();
      const narrow = window.innerWidth < SHEET_BELOW;
      const out = r.top < 70 || r.bottom > window.innerHeight * (narrow ? 0.5 : 0.85);
      if (out) el.scrollIntoView({ block: narrow ? "start" : "center", behavior: lessMotion() ? "auto" : "smooth" });
    }
    const fit = () => {
      const box = card.current;
      if (!box) return;
      const now = findTarget(target);
      if (window.innerWidth < SHEET_BELOW) {
        // A sheet at the foot, unless that would cover the top of what it points at (a button fixed at the foot):
        // then at the top.
        const low = now && now.getBoundingClientRect().top + 48 > window.innerHeight - box.offsetHeight - GAP;
        return setPlace({ mode: low ? "sheet-top" : "sheet" });
      }
      if (!now) return setPlace({ mode: "center" });
      const r = now.getBoundingClientRect();
      const w = box.offsetWidth;
      const h = box.offsetHeight;
      // A short screen (a phone on its side): the card in the middle, scrolling inside itself.
      if (h + 24 > window.innerHeight) return setPlace({ mode: "center" });
      const clampX = (x: number) => Math.min(Math.max(12, x), window.innerWidth - w - 12);
      const clampY = (y: number) => Math.min(Math.max(12, y), window.innerHeight - h - 12);
      // Under the element, else over it, else beside it (a tall bar), else as low as it fits.
      if (r.bottom + GAP + h < window.innerHeight)
        return setPlace({ mode: "near", top: r.bottom + GAP, left: clampX(r.left + r.width / 2 - w / 2) });
      if (r.top - GAP - h > 0)
        return setPlace({ mode: "near", top: r.top - GAP - h, left: clampX(r.left + r.width / 2 - w / 2) });
      const top = clampY(r.top + r.height / 2 - h / 2);
      if (r.right + GAP + w < window.innerWidth) return setPlace({ mode: "near", top, left: r.right + GAP });
      if (r.left - GAP - w > 0) return setPlace({ mode: "near", top, left: r.left - GAP - w });
      setPlace({ mode: "near", top: clampY(window.innerHeight - h), left: clampX(r.left + r.width / 2 - w / 2) });
    };
    fit();
    let frame = 0;
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    window.addEventListener("resize", later);
    window.addEventListener("scroll", later, true);
    // The card grows when its font arrives or its text wraps anew: placed again then too.
    const grow = new ResizeObserver(later);
    if (card.current) grow.observe(card.current);
    const settle = window.setTimeout(fit, 450);
    return () => {
      el?.classList.remove("nb-tour-target");
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      window.removeEventListener("resize", later);
      window.removeEventListener("scroll", later, true);
      grow.disconnect();
    };
  }, [step, target]);

  // Each step is read out. The first: focus goes to the card, which names the tour and says the step. The next ones:
  // focus stays on "Next", and the new step is said.
  useEffect(() => {
    if (step === null) return;
    if (!opened.current) {
      opened.current = true;
      card.current?.focus({ preventScroll: true });
    } else {
      nextBtn.current?.focus({ preventScroll: true });
      announce(
        `${t("tour.step", { n: t.num(step + 1), total: t.num(total) })}. ${t(`tour.${id}.${step + 1}.title`)}. ${t(`tour.${id}.${step + 1}.body`).replace(/\n/g, " ")}`,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // A click anywhere but the card puts the tour aside (a click, not a touch that scrolls the page).
  useEffect(() => {
    if (step === null) return;
    const away = (e: MouseEvent) => {
      if (card.current && !card.current.contains(e.target as Node)) pause(false);
    };
    document.addEventListener("click", away, true);
    return () => document.removeEventListener("click", away, true);
  });

  if (step === null && paused === null) return null;

  if (step === null) {
    // Put aside: one small button brings it back where it stopped (the last tour put aside has it).
    if (parkedNow !== id) return null;
    const at = paused ?? 0;
    return createPortal(
      <div className="nb-tour-resume" role="group" aria-label={t(`tour.${id}.name`)}>
        <button
          type="button"
          className="nb-tour-resume-go nb-tr-press"
          onClick={() => {
            if (owner && owner !== id) return;
            setParked(null);
            setPaused(null);
            setOwner(id);
            setStep(at);
          }}
        >
          <Icon name="question" size={20} />
          {t("tour.resume", { n: t.num(at + 1), total: t.num(total) })}
        </button>
        <button
          type="button"
          className="nb-tour-resume-x"
          aria-label={t("tour.skipFor", { name: t(`tour.${id}.name`) })}
          title={t("tour.skip")}
          onClick={() => close("skip")}
        >
          <Icon name="cross" size={16} />
        </button>
      </div>,
      document.body,
    );
  }

  const last = step === total - 1;
  const lines = t(`tour.${id}.${step + 1}.body`).split("\n");
  return createPortal(
    <div
      ref={card}
      role="dialog"
      aria-modal="false"
      aria-labelledby={`${uid}-t`}
      aria-describedby={`${uid}-b`}
      tabIndex={-1}
      className={`nb-tour nb-tour-${place.mode}`}
      style={place.mode === "near" ? { top: place.top, left: place.left } : undefined}
      onKeyDown={(e) => {
        // The card's keys are its own: no page shortcut fires while it has the focus.
        e.stopPropagation();
        if (e.key === "Escape") pause(true);
      }}
    >
      <p className="nb-tour-count">
        <span className="nb-sr-only">{t(`tour.${id}.name`)} · </span>
        {t("tour.step", { n: t.num(step + 1), total: t.num(total) })}
      </p>
      <h2 className="nb-tour-title" id={`${uid}-t`}>
        {t(`tour.${id}.${step + 1}.title`)}
      </h2>
      <div className="nb-tour-body" id={`${uid}-b`}>
        {lines.length > 1 ? (
          <>
            <p className="nb-m0">{lines[0]}</p>
            <ul>
              {lines.slice(1).map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </>
        ) : (
          <p className="nb-m0">{lines[0]}</p>
        )}
      </div>
      <div className="nb-tour-dots" aria-hidden="true">
        {steps.map((_, k) => (
          <i key={k} className={k === step ? "on" : undefined} />
        ))}
      </div>
      <div className="nb-tour-btns">
        {!last && (
          <button type="button" className="nb-btn nb-btn-quiet nb-w-auto" onClick={() => close("skip")}>
            {t("tour.skip")}
          </button>
        )}
        <span className="nb-grow" />
        {step > 0 && (
          <button type="button" className="nb-btn nb-btn-soft nb-w-auto" onClick={() => go(step - 1)}>
            {t("tour.back")}
          </button>
        )}
        <button
          ref={nextBtn}
          type="button"
          className="nb-btn nb-btn-ok nb-w-auto"
          onClick={() => (last ? close("done") : go(step + 1))}
        >
          {t(last ? "tour.done" : "tour.next")}
        </button>
      </div>
      {/* Last in reading order, top corner on screen: "close for now", like a click elsewhere. */}
      <button
        type="button"
        className="nb-tour-x"
        aria-label={t("tour.close")}
        title={t("tour.close")}
        onClick={() => pause(true)}
      >
        <Icon name="cross" size={18} />
      </button>
    </div>,
    document.body,
  );
}
