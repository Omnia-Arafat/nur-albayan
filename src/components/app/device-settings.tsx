"use client";

import { useEffect } from "react";

import { useSetting } from "@/components/app/sound";
import { active } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

/** Applies the active profile's display settings to the page (data-colours, data-motion, data-theme, data-font-scale, data-spacing, data-contrast on <html>). */
export function DeviceSettings() {
  const settings = active(useDevice())?.settings ?? {};
  const colours = settings.colours !== false;
  const lessMotion = settings.lessMotion === true;
  const theme = useSetting<string>("display.themeMode", "light");
  const fontScale = useSetting<string>("display.fontScale", "normal");
  const spacing = useSetting<string>("display.spacing", "normal");
  const highContrast = useSetting<boolean>("display.highContrast", false) === true;
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.colours = colours ? "on" : "off";
    root.dataset.motion = lessMotion ? "less" : "full";
    root.dataset.theme = theme === "dark" || theme === "system" ? theme : "light";
    root.dataset.fontScale = fontScale === "large" || fontScale === "xlarge" ? fontScale : "normal";
    root.dataset.spacing = spacing === "wide" ? "wide" : "normal";
    root.dataset.contrast = highContrast ? "high" : "normal";
  }, [colours, lessMotion, theme, fontScale, spacing, highContrast]);
  return null;
}
