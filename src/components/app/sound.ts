"use client";

import { useCallback, useMemo } from "react";

import { useApp } from "@/components/app/app-data";
import { active } from "@/modules/progress/local";
import { useClassSettings } from "@/modules/settings/class-store";
import { LOCKED_KEY } from "@/modules/settings/shared";
import { useDevice } from "@/modules/progress/store";
import { withMastery } from "@/modules/scoring/engine";
import { type CueKey, playCue, sounds } from "@/modules/sound/cues";

/**
 * Every setting as the learner sees it: their own choice on this device, else their class's, else the platform's.
 * A setting their teacher locked for the class skips the learner's own choice.
 */
export function useSettings() {
  const { catalog } = useApp();
  const mine = active(useDevice())?.settings ?? {};
  const cls = useClassSettings();
  const locked = lockedOf(cls);
  return <T>(key: string, fallback: T) =>
    ((locked.includes(key) ? undefined : mine[key]) ?? cls[key] ?? catalog.settings[key] ?? fallback) as T;
}

/** The settings the learner's teacher locked for their class (see LOCKABLE). */
export const lockedOf = (cls: Record<string, unknown>) =>
  Array.isArray(cls[LOCKED_KEY])
    ? (cls[LOCKED_KEY] as unknown[]).filter((k): k is string => typeof k === "string")
    : [];

/** The locked settings, for the settings page to show them as set by the teacher. */
export const useLockedSettings = () => lockedOf(useClassSettings());

/** One setting as the learner sees it (see useSettings). */
export function useSetting<T>(key: string, fallback: T): T {
  return useSettings()(key, fallback);
}

/**
 * The scoring rules, with the number of right reads in a row that take a word out of the mistake bank as the
 * learner's class (or the platform) sets it (lesson.masteryCount).
 */
export function useScoring() {
  const { catalog } = useApp();
  const n = Number(useSetting("lesson.masteryCount", 0));
  const rules = catalog.scoring;
  return useMemo(() => (rules ? withMastery(rules, n) : null), [rules, n]);
}

/** True when points, totals and rankings are hidden for this learner (gamification.hideScores); encouragement stays. */
export const useHideScores = () => useSetting<boolean>("gamification.hideScores", false) === true;

/** play("correct") etc., honouring the sound on/off and volume settings. */
export function useSound() {
  const on = useSetting<boolean>("sound.enabled", true) !== false;
  const volume = Number(useSetting("sound.volume", 80));
  return useCallback((key: CueKey) => on && playCue(sounds, key, volume), [on, volume]);
}
