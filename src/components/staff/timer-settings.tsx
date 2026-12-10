"use client";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import type { TimerView } from "@/modules/teach/timer";

import { SettingControl } from "./setting-control";

/** A teacher's own choices for the class timer: switch it off, or set its ready-made times. */
export function TimerSettings({ view }: { view: TimerView }) {
  const t = useT();
  return (
    <section className="nb-card nb-anim-rise nb-stack" id="class-timer" aria-labelledby="nb-timer-settings">
      <h2 id="nb-timer-settings" className="nb-h2 nb-m0">
        <Icon name="timer" size={26} /> {t("timer.title")}
      </h2>
      <p className="nb-muted nb-m0">{t("timer.settingsIntro")}</p>
      {view.siteEnabled ? (
        view.mine.map((s) => (
          <SettingControl
            key={s.key}
            setting={{ ...s, options: null, min: null, max: null, step: null }}
            endpoint="/api/v1/me/timer"
          />
        ))
      ) : (
        <p className="nb-m0">{t("timer.siteOff")}</p>
      )}
    </section>
  );
}
