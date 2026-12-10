"use client";

import { useMemo } from "react";

import { useApp } from "@/components/app/app-data";
import { useSetting } from "@/components/app/sound";

/**
 * The games this learner may play: those the site has on (the catalog holds no other), less any their
 * teacher hid for the class.
 */
export function useGames() {
  const { catalog } = useApp();
  const hidden = useSetting<unknown>("games.hidden", []);
  return useMemo(() => {
    const off = new Set(Array.isArray(hidden) ? hidden : []);
    return catalog.games.filter((g) => !off.has(g.key));
  }, [catalog.games, hidden]);
}
