"use client";

import { useEffect, useState } from "react";

import { useT } from "@/components/app/app-data";
import { useSetting } from "@/components/app/sound";
import { pillVars } from "@/components/book/word";
import { characterImage, characterOf, COMPANION_SETTING } from "@/modules/characters";
import { active } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

/**
 * The learner's reading friend (Farida unless they picked another on their profile) pops up to cheer:
 * ten right answers in a row, a page done well, a new level, and the walk to the next page. Each moment
 * has a few lines per friend's gender (companion.<f|m>.<moment>.<n>), one picked at random.
 */
export type FaridaMoment = "streak" | "page" | "level" | "next";

type Cheer = { moment: FaridaMoment; vars: Record<string, string | number>; at: number };

const listeners = new Set<(c: Cheer) => void>();

/** Ask the reading friend to say something; the host in the layout shows it, and it stays across a page change. */
export function cheerFarida(moment: FaridaMoment, vars: Record<string, string | number> = {}) {
  const c = { moment, vars, at: Date.now() };
  listeners.forEach((l) => l(c));
}

/** The active profile's reading friend. */
export function useCompanion() {
  return characterOf(active(useDevice())?.settings[COMPANION_SETTING]);
}

/** The reading friend's picture in a round frame of their colour. Decorative unless given a label. */
export function Companion({ size = 88, label, className }: { size?: number; label?: string; className?: string }) {
  const c = useCompanion();
  const t = useT();
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a small local SVG; no resizing needed
    <img
      src={characterImage(c.key)}
      alt={label ? t(`companion.name.${c.key}`) : ""}
      width={size}
      height={size}
      className={`nb-companion ${className ?? ""}`}
      style={pillVars(c.palette)}
    />
  );
}

/** How long the friend stays on screen. */
const SHOW_MS = 4500;

/** Mounted once in the layout. Respects "Sounds and cheers": with it off, the friend stays quiet. */
export function FaridaHost() {
  const t = useT();
  const friend = useCompanion();
  const on = useSetting<unknown>("sound.enabled", true) !== false;
  const [cheer, setCheer] = useState<Cheer | null>(null);
  useEffect(() => {
    const l = (c: Cheer) => setCheer(c);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  useEffect(() => {
    if (!cheer) return;
    const id = window.setTimeout(() => setCheer(null), SHOW_MS);
    return () => window.clearTimeout(id);
  }, [cheer]);
  if (!cheer || !on) return null;
  const base = `companion.${friend.gender}.${cheer.moment}`;
  let n = 0;
  while (t.has(`${base}.${n + 1}`)) n++;
  const line = n ? t(`${base}.${(cheer.at % n) + 1}`, cheer.vars) : "";
  if (!line) return null;
  const name = t(`companion.name.${friend.key}`);
  return (
    <button
      key={cheer.at}
      type="button"
      className="nb-farida nb-anim-pop"
      onClick={() => setCheer(null)}
      aria-label={t(`companion.${friend.gender}.close`, { name })}
    >
      <Companion size={88} className="nb-farida-face" />
      <span className="nb-farida-bubble" role="status">
        <b>{name}</b>
        <span className="nb-sr-only">{t("a11y.sep")}</span>
        <span>{line}</span>
      </span>
    </button>
  );
}
