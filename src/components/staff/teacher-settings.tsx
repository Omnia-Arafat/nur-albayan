"use client";

import { PageHead } from "@/components/book/parts";
import { TeacherCardForm } from "@/components/staff/teacher-card-form";
import type { TeacherCardInput } from "@/modules/teachers/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useT } from "@/components/app/app-data";
import { Switch } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import type { TimerView } from "@/modules/teach/timer";
import type { TeachToolsView } from "@/modules/teach/tools";

import { ClassPicker } from "./class-picker";
import { byGroup, SettingControl, type SettingView } from "./setting-control";
import { LessonScreenSettings, TeachToolsSettings } from "./teach-tools-settings";
import { TimerSettings } from "./timer-settings";

/**
 * A teacher's one settings screen: first their settings for all their readers (on their device and in their
 * classes), one block per group; then what one class sets differently, with its lock; then the teaching tools and
 * the class timer, which follow them into every class; then their card. One student's own settings are in that
 * student's report.
 */
export function TeacherSettings({
  classesOn,
  classes,
  current,
  settings,
  defaults,
  tools,
  timer,
  card,
}: {
  classesOn: boolean;
  classes: { id: string; name: string; students: number }[];
  current: { id: string; name: string } | null;
  settings: SettingView[];
  defaults: SettingView[];
  tools: TeachToolsView;
  timer: TimerView;
  card: TeacherCardInput;
}) {
  const t = useT();
  const router = useRouter();
  const [said, setSaid] = useState("");
  const setClasses = async (on: boolean) => {
    const r = await fetch("/api/v1/me/classes", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ on }),
    }).catch(() => null);
    if (!r?.ok) return setSaid(t("classes.failed"));
    setSaid(on ? t("teacher.classesNowOn") : t("teacher.classesNowOff"));
    router.refresh();
  };
  return (
    <div className="nb-stack-lg">
      <PageHead title={t("staff.settings")} intro={t("teacher.settingsIntro")} />
      <section className="nb-card nb-anim-rise" aria-labelledby="nb-classes-mode">
        <h2 className="nb-h2 nb-m0" id="nb-classes-mode">
          {t("setting.group.classes")}
        </h2>
        <p className="nb-muted nb-m0">{t("teacher.classesIntro")}</p>
        <Switch label={t("setting.teacher.classes")} checked={classesOn} onChange={(on) => void setClasses(on)} />
        <p className="nb-muted nb-m0" role="status">
          {said}
        </p>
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
      {!classesOn ? null : current ? (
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
        <LessonScreenSettings view={tools} />
        <TimerSettings view={timer} />
      </div>
      <TeacherCardForm card={card} />
    </div>
  );
}
