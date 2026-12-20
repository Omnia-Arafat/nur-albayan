"use client";

import { useEffect } from "react";

import { opening } from "./opening";
import type { AccountLink } from "./sync";

/**
 * Counts how the site is used, for the admin's tool-usage page: each tool opened or switched on, and for staff the
 * time the site is open in front of them. Counts are kept here and sent in one small request every five minutes and when
 * the page is left, never one per click.
 */
const uses = new Map<string, number>();
let seconds = 0;

/** One use of a tool (see modules/usage/tools). */
export function track(tool: string) {
  uses.set(tool, (uses.get(tool) ?? 0) + 1);
}

/** Counts one use when a screen opens. */
export function useToolUse(tool: string | null | undefined) {
  useEffect(() => {
    if (tool) track(tool);
  }, [tool]);
}

function send() {
  if (!uses.size && seconds < 5) return;
  const body = JSON.stringify({ seconds: Math.round(seconds), uses: Object.fromEntries(uses) });
  uses.clear();
  seconds = 0;
  void fetch("/api/v1/usage", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}

/** Time counts while the page is visible and someone has used it in the last few minutes. */
const TICK_MS = 5_000;
const IDLE_MS = 5 * 60_000;
/** Every five minutes (and when the page is hidden or left): each report is a server call, so a tab left open costs little. */
const SEND_MS = 5 * 60_000;

export function UsageTracker() {
  useEffect(() => {
    let staff = false;
    void opening<AccountLink>("me", "/api/v1/me").then((a) => {
      staff = Boolean(a?.viewer?.staff);
    });
    let lastInput = Date.now();
    const input = () => {
      lastInput = Date.now();
    };
    const tick = window.setInterval(() => {
      if (staff && document.visibilityState === "visible" && Date.now() - lastInput < IDLE_MS)
        seconds += TICK_MS / 1000;
    }, TICK_MS);
    const every = window.setInterval(send, SEND_MS);
    const hidden = () => document.visibilityState === "hidden" && send();
    const events = ["pointerdown", "keydown", "wheel", "touchstart", "pointermove"] as const;
    for (const e of events) window.addEventListener(e, input, { passive: true });
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", send);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(every);
      for (const e of events) window.removeEventListener(e, input);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", send);
    };
  }, []);
  return null;
}
