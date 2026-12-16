"use client";

import { useEffect, useState } from "react";

import type { TeachToolsView } from "@/modules/teach/tools";

import { opening } from "./opening";

/**
 * The teaching tools as this person sees them (GET /api/v1/me/teach-tools), kept once for the whole visit so each
 * lesson and game opened after the first asks nothing more; asked again after a teacher changes their own choice.
 */
let held: Promise<TeachToolsView | null> | null = null;

const load = (fresh: boolean): Promise<TeachToolsView | null> =>
  fresh
    ? fetch("/api/v1/me/teach-tools", { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<TeachToolsView>) : null))
        .catch(() => null)
    : opening<TeachToolsView>("teachTools", "/api/v1/me/teach-tools");

/** Forgets what was kept (on signing out, so the next person on this browser is not shown it). */
export const forgetTeachView = () => {
  held = null;
};

/** Null until known: callers then show what they show by default. */
export function useTeachView(): TeachToolsView | null {
  const [view, setView] = useState<TeachToolsView | null>(null);
  useEffect(() => {
    let live = true;
    const show = (p: Promise<TeachToolsView | null>) => void p.then((v) => live && setView(v));
    // A failed ask is not kept: the next screen asks again.
    held ??= load(false).then((v) => {
      if (!v) held = null;
      return v;
    });
    show(held);
    const again = () => {
      held = load(true);
      show(held);
    };
    window.addEventListener("nb-teach-tools", again);
    return () => {
      live = false;
      window.removeEventListener("nb-teach-tools", again);
    };
  }, []);
  return view;
}
