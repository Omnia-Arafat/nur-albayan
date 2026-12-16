"use client";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import { TEACH_LESSON_KEYS, type TeachToolsView } from "@/modules/teach/tools";

import { SettingControl } from "./setting-control";

const control = (s: TeachToolsView["mine"][number]) => ({ ...s, options: null, min: null, max: null, step: null });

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
        view.mine
          .filter((s) => !TEACH_LESSON_KEYS.includes(s.key))
          .map((s) => (
            <SettingControl
              key={s.key}
              setting={control(s)}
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

/** What a teacher sees on their own lesson screen: the top bar's buttons and the lesson menu's guidance. */
export function LessonScreenSettings({ view }: { view: TeachToolsView }) {
  const t = useT();
  const rows = view.mine.filter((s) => TEACH_LESSON_KEYS.includes(s.key));
  if (!rows.length) return null;
  return (
    <section className="nb-card nb-anim-rise nb-stack" id="lesson-screen" aria-labelledby="nb-lesson-screen">
      <h2 id="nb-lesson-screen" className="nb-h2 nb-m0">
        <Icon name="book" size={26} /> {t("teach.lessonTitle")}
      </h2>
      <p className="nb-muted nb-m0">{t("teach.lessonIntro")}</p>
      {rows.map((s) => (
        <SettingControl key={s.key} setting={control(s)} endpoint="/api/v1/me/teach-tools" />
      ))}
    </section>
  );
}
