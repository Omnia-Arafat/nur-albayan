"use client";

import { useEffect, useState } from "react";

import { useT } from "@/components/app/app-data";
import { useSetting } from "@/components/app/sound";

/**
 * Farida, the book's friend, pops up to cheer the learner on: ten right answers in a row, a page done
 * well, a new level, and the walk to the next page. Each moment has a few lines (farida.<moment>.1, .2...)
 * and one is picked at random. The picture is a public-domain drawing from Openclipart.
 */
export type FaridaMoment = "streak" | "page" | "level" | "next";

type Cheer = { moment: FaridaMoment; vars: Record<string, string | number>; at: number };

const listeners = new Set<(c: Cheer) => void>();

/** Ask Farida to say something; the host in the layout shows it, and it stays across a page change. */
export function cheerFarida(moment: FaridaMoment, vars: Record<string, string | number> = {}) {
  const c = { moment, vars, at: Date.now() };
  listeners.forEach((l) => l(c));
}

/** How long Farida stays on screen. */
const SHOW_MS = 4500;

/** Mounted once in the layout. Respects "Sounds and cheers": with it off, Farida stays quiet. */
export function FaridaHost() {
  const t = useT();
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
  let n = 0;
  while (t.has(`farida.${cheer.moment}.${n + 1}`)) n++;
  const line = n ? t(`farida.${cheer.moment}.${(cheer.at % n) + 1}`, cheer.vars) : "";
  if (!line) return null;
  return (
    <button
      key={cheer.at}
      type="button"
      className="nb-farida nb-anim-pop"
      onClick={() => setCheer(null)}
      aria-label={t("farida.close")}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a small local SVG; no resizing needed */}
      <img src="/characters/farida.svg" alt="" width={88} height={88} className="nb-farida-face" />
      <span className="nb-farida-bubble" role="status">
        <b>{t("farida.name")}</b>
        <span>{line}</span>
      </span>
    </button>
  );
}
