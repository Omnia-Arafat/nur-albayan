"use client";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import type { TeachToolsView } from "@/modules/teach/tools";

import { SettingControl } from "./setting-control";

/** A teacher's own choices for the teaching tools side bar: switch it off, or leave some tools out. */
export function TeachToolsSettings({ view }: { view: TeachToolsView }) {
  const t = useT();
  return (
    <section className="nb-card nb-anim-rise nb-stack" id="teach-tools" aria-labelledby="nb-teach-settings">
      <h2 id="nb-teach-settings" className="nb-h2 nb-m0">
        <Icon name="tools" size={26} /> {t("teach.title")}
      </h2>
      <p className="nb-muted nb-m0">{t("teach.settingsIntro")}</p>
      {view.siteEnabled ? (
        view.mine.map((s) => (
          <SettingControl
            key={s.key}
            setting={{ ...s, options: null, min: null, max: null, step: null }}
            endpoint="/api/v1/me/teach-tools"
            lockedTools={view.siteHidden}
          />
        ))
      ) : (
        <p className="nb-m0">{t("teach.siteOff")}</p>
      )}
    </section>
  );
}
