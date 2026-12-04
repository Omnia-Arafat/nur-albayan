"use client";

import { useCallback } from "react";

import { useApp } from "@/components/app/app-data";
import { useSetting } from "@/components/app/sound";

/** A voice on this device for the language, preferring the exact region (ar-SA) over any Arabic one. */
function voiceFor(lang: string) {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()))
  );
}

// Some browsers load their voices a moment after the page; asking once warms the list up.
if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.getVoices();

/**
 * say("أحسنت!") reads a cheer aloud with the device's own voice for the interface language, at the
 * sound volume, and only while "Sounds and cheers" is on. Silent where the device has no voice for
 * that language, so Arabic is never read with an English voice.
 */
export function useSpeak() {
  const { locale } = useApp();
  const on = useSetting<boolean>("sound.enabled", true) !== false;
  const volume = Number(useSetting("sound.volume", 80));
  return useCallback(
    (text: string) => {
      if (!on || volume <= 0 || !text.trim() || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      // Speech is a bonus: whatever the device's voice does, grading carries on.
      try {
        const voice = voiceFor(locale.code);
        if (!voice) return;
        const say = new SpeechSynthesisUtterance(text);
        say.voice = voice;
        say.lang = voice.lang;
        say.volume = Math.min(1, volume / 100);
        say.rate = 0.95;
        say.pitch = 1.15;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(say);
      } catch {
        // No voice this time.
      }
    },
    [on, volume, locale.code],
  );
}
