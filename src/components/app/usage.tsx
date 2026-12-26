"use client";

import { useEffect } from "react";

import { opening } from "./opening";
import type { AccountLink } from "./sync";
import { type Counts, createUsageStore } from "./usage-store";

/**
 * Counts how the site is used, for the admin's tool-usage page: each tool opened or switched on, and for staff the
 * time the site is open in front of them. Counts are kept here and on the device (usage-store), and sent in one small
 * request every ten minutes, when the page is left, or when it is hidden a while after the last report; never one per
 * click. A tab that is killed before it sends loses nothing: its counts go with a later visit's report.
 */
const uses = new Map<string, number>();
let seconds = 0;
let lastSent = Date.now();
let store: ReturnType<typeof createUsageStore> | null = null;

/** Time counts while the page is visible and someone has used it in the last few minutes. */
const TICK_MS = 5_000;
const IDLE_MS = 5 * 60_000;
/** Every ten minutes: each report is a server call (and a database write), so a tab left open costs little. */
const SEND_MS = 10 * 60_000;
/** Hiding the page (switching app on a phone) sends only when the last report is at least this old. */
const HIDDEN_GAP_MS = 2 * 60_000;
/** The server takes at most 600 seconds in one report: a report goes before the time gets there. */
const REPORT_MAX = 600;
const SEND_AT_SECONDS = 540;
const REPORT_TOOLS = 60;
/** How often a living tab refreshes its entry on the device, so another tab never takes it. */
const KEEP_EVERY_MS = 60_000;

/** Adds counts to this tab's (sign 1), or takes them off (sign -1). */
function add(c: Counts, sign: 1 | -1) {
  seconds = Math.max(0, seconds + sign * c.seconds);
  for (const [tool, n] of Object.entries(c.uses)) {
    const left = (uses.get(tool) ?? 0) + sign * n;
    if (left > 0) uses.set(tool, left);
    else uses.delete(tool);
  }
}

/** Counts this tab wrote that another tab has since sent are taken off here, so nothing is sent twice. */
function reconcile() {
  const t = store?.taken();
  if (t) add(t, -1);
}

function keep() {
  reconcile();
  store?.write({ seconds, uses: Object.fromEntries(uses) });
}

/** One use of a tool (see modules/usage/tools). */
export function track(tool: string) {
  uses.set(tool, (uses.get(tool) ?? 0) + 1);
  keep();
}

/** Counts one use when a screen opens. */
export function useToolUse(tool: string | null | undefined) {
  useEffect(() => {
    if (tool) track(tool);
  }, [tool]);
}

function send() {
  reconcile();
  if (!uses.size && seconds < 5) return;
  const sent = Math.min(REPORT_MAX, Math.round(seconds));
  // The server takes at most 60 tools in one report; any more wait for the next.
  const tools = [...uses].slice(0, REPORT_TOOLS);
  const body = JSON.stringify({ seconds: sent, uses: Object.fromEntries(tools) });
  for (const [tool] of tools) uses.delete(tool);
  // Time over one report's share (from killed tabs brought back together) waits for the next report.
  seconds = Math.max(0, seconds - sent);
  lastSent = Date.now();
  store?.write({ seconds, uses: Object.fromEntries(uses) });
  void fetch("/api/v1/usage", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}

export function UsageTracker() {
  useEffect(() => {
    try {
      store ??= createUsageStore(window.localStorage, crypto.randomUUID());
      add(store.claim(), 1);
      keep();
    } catch {
      // No storage on this device: the counts stay in memory, as they did before.
    }
    let staff = false;
    void opening<AccountLink>("me", "/api/v1/me").then((a) => {
      staff = Boolean(a?.viewer?.staff);
    });
    let lastInput = Date.now();
    let lastKept = Date.now();
    const input = () => {
      lastInput = Date.now();
    };
    const tick = window.setInterval(() => {
      if (staff && document.visibilityState === "visible" && Date.now() - lastInput < IDLE_MS)
        seconds += TICK_MS / 1000;
      if (seconds >= SEND_AT_SECONDS) send();
      else if (Date.now() - lastKept >= KEEP_EVERY_MS) {
        lastKept = Date.now();
        keep();
      }
    }, TICK_MS);
    const every = window.setInterval(send, SEND_MS);
    const hidden = () => {
      if (document.visibilityState !== "hidden") return;
      keep();
      if (Date.now() - lastSent >= HIDDEN_GAP_MS) send();
    };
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
