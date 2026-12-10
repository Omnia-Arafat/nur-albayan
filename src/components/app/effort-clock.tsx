"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { active, addEffort } from "@/modules/progress/local";
import { useDevice, updateProfile } from "@/modules/progress/store";

/** How often the clock adds the time read (seconds), and how long without a touch or a key still counts. */
const TICK = 30;
const IDLE = 90;
/** The screens where the learner reads: pages and cards, games, review and the mistake bank. */
const READING = /^\/[a-z]{2}\/(cards|games|review|mistakes)(\/|$)/;

/**
 * Counts the learner's reading time into their effort log: every half minute spent on a reading screen,
 * with the tab in view and a touch, click or key in the last minute and a half. Renders nothing.
 */
export function EffortClock() {
  const path = usePathname();
  const id = active(useDevice())?.id ?? null;
  useEffect(() => {
    if (!id || !READING.test(path)) return;
    let last = Date.now();
    const touch = () => {
      last = Date.now();
    };
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible" || Date.now() - last > IDLE * 1000) return;
      updateProfile(id, (p) => addEffort(p, { seconds: TICK }));
    }, TICK * 1000);
    return () => {
      window.clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, touch));
    };
  }, [id, path]);
  return null;
}
