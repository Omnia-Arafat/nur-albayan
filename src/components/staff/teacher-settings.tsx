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
 * A teacher's one settings screen: first their settings for all their readers (on their device and in their
 * classes), one block per group; then what one class sets differently, with its lock; then the teaching tools and
 * the class timer, which follow them into every class; then their card. One student's own settings are in that
 * student's report.
 */
export function TeacherSettings({
  classes,
  current,
  settings,
  defaults,
  tools,
  timer,
  card,
}: {
  classes: { id: string; name: string; students: number }[];
  current: { id: string; name: string } | null;
  settings: SettingView[];
  defaults: SettingView[];
  tools: TeachToolsView;
  timer: TimerView;
  card: TeacherCardInput;
}) {
  const t = useT();
  return (
    <div className="nb-stack-lg">
      <section className="nb-card nb-anim-rise">
        <h1 className="nb-h1">{t("staff.settings")}</h1>
        <p className="nb-muted nb-m0">{t("teacher.settingsIntro")}</p>
      </section>
      <section className="nb-card nb-anim-rise nb-overflow-visible" aria-labelledby="nb-my-defaults">
        <h2 className="nb-h2 nb-m0" id="nb-my-defaults">
          {t("teacher.myDefaults")}
        </h2>
        <p className="nb-muted nb-m0">{t("teacher.myDefaultsIntro")}</p>
        <div className="nb-settings-grid nb-settings-inner">
          {byGroup(defaults).map(({ group, items }) => (
            <div key={group} className="nb-settings-group">
              <h3 className="nb-h3 nb-m0">{t(`setting.group.${group}`)}</h3>
              {items.map((s) => (
                <SettingControl key={s.key} setting={s} endpoint="/api/v1/me/defaults" nested />
              ))}
            </div>
          ))}
        </div>
      </section>
      {current ? (
        <section className="nb-card nb-anim-rise nb-overflow-visible" aria-labelledby="nb-class-settings">
          <div className="nb-teacher-top">
            <div>
              <h2 className="nb-h2 nb-m0" id="nb-class-settings">
                {t("teacher.classSettingsOf", { name: current.name })}
              </h2>
              <p className="nb-muted nb-m0">{t("teacher.classSettingsIntro")}</p>
            </div>
            {classes.length > 1 && (
              <span className="nb-row nb-center-y">
                <ClassPicker classes={classes} current={current.id} />
              </span>
            )}
          </div>
          <details className="nb-details">
            <summary>{t("teacher.classSettingsOpen", { name: current.name })}</summary>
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
          </details>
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
        <TeachToolsSettings view={tools} />
        <TimerSettings view={timer} />
      </div>
      <TeacherCardForm card={card} />
    </div>
  );
}
