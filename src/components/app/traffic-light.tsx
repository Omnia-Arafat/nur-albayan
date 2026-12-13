"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { announce } from "@/components/app/announce";
import { useT } from "@/components/app/app-data";
import { playCue, sounds } from "@/modules/sound/cues";

type Light = "red" | "green";

/**
 * A traffic light in the teaching tools, as in the interactive mushaf: red when a learner reads wrong, green when
 * they read right. The whole screen glows in that colour for a moment, with a short sound. It grades nothing.
 */
export function TrafficLight() {
  const t = useT();
  const [glow, setGlow] = useState<{ light: Light; n: number } | null>(null);
  useEffect(() => {
    if (!glow) return;
    const id = window.setTimeout(() => setGlow(null), 1400);
    return () => window.clearTimeout(id);
  }, [glow]);
  const show = (light: Light) => {
    playCue(sounds, light === "red" ? "light-red" : "light-green", 80);
    announce(t(`teach.light.${light}`));
    setGlow((g) => ({ light, n: (g?.n ?? 0) + 1 }));
  };
  return (
    <>
      <div className="nb-teach-lights" role="group" aria-label={t("teach.light")}>
        {(["red", "green"] as const).map((light) => (
          <button
            key={light}
            type="button"
            className="nb-teach-btn nb-teach-light"
            data-light={light}
            title={t(`teach.light.${light}`)}
            aria-label={t(`teach.light.${light}`)}
            onClick={() => show(light)}
          >
            <span aria-hidden="true" />
          </button>
        ))}
      </div>
      {glow &&
        createPortal(
          <div key={glow.n} className="nb-light-glow" data-light={glow.light} aria-hidden="true" />,
          document.body,
        )}
    </>
  );
}
