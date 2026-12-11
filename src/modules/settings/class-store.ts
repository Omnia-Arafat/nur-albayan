"use client";

import { useSyncExternalStore } from "react";

import { opening } from "@/components/app/opening";

/** Where the browser keeps the last class settings it was sent, so they still apply offline. */
const KEY = "nur-albayan.class-settings.v1";

type Values = Record<string, unknown>;
const EMPTY: Values = {};
const listeners = new Set<() => void>();
let cache: Values | null = null;
let asked = false;

function read(): Values {
  if (cache) return cache;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    cache = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Values) : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(next: Values) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode or full storage: the settings still apply for this visit.
  }
  listeners.forEach((l) => l());
}

/** Asks the server once per visit (with the page's opening request); a failed request (offline) keeps the last copy. */
export function refreshClassSettings() {
  void opening<{ settings: Values }>("classSettings", "/api/v1/me/class-settings").then(
    (d) => d && write(d.settings ?? EMPTY),
  );
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  if (!asked) {
    asked = true;
    refreshClassSettings();
  }
  return () => listeners.delete(l);
};

/**
 * What the signed-in person's teachers set for their classes (empty for a guest). Server render and
 * first paint see nothing; the browser fills it in.
 */
export const useClassSettings = () => useSyncExternalStore(subscribe, read, () => EMPTY);
