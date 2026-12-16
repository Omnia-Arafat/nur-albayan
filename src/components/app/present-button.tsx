"use client";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";

import { usePresent } from "./present";

/** The switch for the screen-sharing view on staff pages (on lesson pages it sits in the teaching tools). */
export function PresentButton() {
  const t = useT();
  const [on, setOn] = usePresent();
  return (
    <button
      type="button"
      className="nb-btn nb-btn-quiet nb-w-auto nb-no-print nb-present-btn"
      aria-pressed={on}
      title={on ? t("present.off") : t("present.on")}
      onClick={() => setOn(!on)}
    >
      <Icon name="share" size={22} tone={on ? "lime" : "lavender"} /> {t("present.short")}
    </button>
  );
}
