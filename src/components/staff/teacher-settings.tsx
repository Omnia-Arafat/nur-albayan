"use client";

import { TeacherCardForm } from "@/components/staff/teacher-card-form";
import type { TeacherCardInput } from "@/modules/teachers/shared";
import Link from "next/link";

import { useT } from "@/components/app/app-data";
import { Icon } from "@/components/book/icon";
import type { TimerView } from "@/modules/teach/timer";
import type { TeachToolsView } from "@/modules/teach/tools";

import { ClassPicker } from "./class-picker";
import { byGroup, SettingControl, type SettingView } from "./setting-control";
import { TeachToolsSettings } from "./teach-tools-settings";
import { TimerSettings } from "./timer-settings";

/**
 * A teacher's settings: first the chosen class's (what its students see), one block per group, then the
 * teacher's own teaching tools and class timer, which follow them into every class.
 */
export function TeacherSettings({
  classes,
  current,
  settings,
  lessonDefaults,
  tools,
  timer,
  card,
}: {
  classes: { id: string; name: string; students: number }[];
  current: { id: string; name: string } | null;
  settings: SettingView[];
  lessonDefaults: SettingView[];
  tools: TeachToolsView;
  timer: TimerView;
  card: TeacherCardInput;
}) {
  const t = useT();
  return (
    <div className="nb-stack-lg">
      <section className="nb-card nb-anim-rise nb-overflow-visible">
        <div className="nb-teacher-top">
          <div>
            <h1 className="nb-h1">{t("staff.settings")}</h1>
            <p className="nb-muted nb-m0">{t("teacher.settingsIntro")}</p>
          </div>
          {current && classes.length > 1 && (
            <span className="nb-row nb-center-y">
              <ClassPicker classes={classes} current={current.id} />
            </span>
          )}
        </div>
      </section>
      {current ? (
        <section className="nb-card nb-anim-rise nb-overflow-visible" aria-labelledby="nb-class-settings">
          <h2 className="nb-h2 nb-m0" id="nb-class-settings">
            {t("teacher.classSettingsOf", { name: current.name })}
          </h2>
          <p className="nb-muted nb-m0">{t("teacher.classSettingsIntro")}</p>
          <div className="nb-settings-grid nb-settings-inner">
            {byGroup(settings).map(({ group, items }) => (
              <div key={group} className="nb-settings-group">
                <h3 className="nb-h3 nb-m0">{t(`setting.group.${group}`)}</h3>
                {items.map((s) => (
                  <SettingControl
                    key={`${current.id}:${s.key}`}
                    setting={s}
                    endpoint={`/api/v1/classrooms/${current.id}/settings`}
                    nested
                  />
                ))}
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section className="nb-card nb-anim-rise">
          <p className="nb-muted nb-m0">{t("teacher.noClass")}</p>
          <Link href={t.href("/teacher/classes")} className="nb-btn nb-btn-ok nb-w-auto nb-self-start">
            <Icon name="grid-3" size={22} /> {t("classes.manage")}
          </Link>
        </section>
      )}
      <div className="nb-settings-grid">
        {lessonDefaults.length > 0 && (
          <section className="nb-card nb-anim-rise nb-stack" aria-labelledby="nb-lesson-defaults">
            <h2 id="nb-lesson-defaults" className="nb-h2 nb-m0">
              <Icon name="book" size={26} /> {t("teacher.lessonDefaults")}
            </h2>
            <p className="nb-muted nb-m0">{t("teacher.lessonDefaultsIntro")}</p>
            {lessonDefaults.map((s) => (
              <SettingControl key={s.key} setting={s} endpoint="/api/v1/me/lesson-defaults" />
            ))}
          </section>
        )}
        <TeachToolsSettings view={tools} />
        <TimerSettings view={timer} />
      </div>
      <TeacherCardForm card={card} />
    </div>
  );
}
