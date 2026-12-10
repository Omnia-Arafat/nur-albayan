"use client";

import { useCallback } from "react";

import { useApp } from "@/components/app/app-data";
import { active } from "@/modules/progress/local";
import { useClassSettings } from "@/modules/settings/class-store";
import { useDevice } from "@/modules/progress/store";
import { type CueKey, playCue, sounds } from "@/modules/sound/cues";

/** Every setting as the learner sees it: their own choice on this device, else their class's, else the platform's. */
export function useSettings() {
  const { catalog } = useApp();
  const mine = active(useDevice())?.settings ?? {};
  const cls = useClassSettings();
  return <T>(key: string, fallback: T) => (mine[key] ?? cls[key] ?? catalog.settings[key] ?? fallback) as T;
}

/** One setting as the learner sees it (see useSettings). */
export function useSetting<T>(key: string, fallback: T): T {
  return useSettings()(key, fallback);
}

/** play("correct") etc., honouring the sound on/off and volume settings. */
export function useSound() {
  const on = useSetting<boolean>("sound.enabled", true) !== false;
  const volume = Number(useSetting("sound.volume", 80));
  return useCallback((key: CueKey) => on && playCue(sounds, key, volume), [on, volume]);
}
