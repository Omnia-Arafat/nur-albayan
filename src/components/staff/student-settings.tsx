"use client";

import { useRef, useState } from "react";

import { useT } from "@/components/app/app-data";

import { byGroup, SettingControl, type SettingView } from "./setting-control";

export type StudentSettingView = SettingView & { fromClass: unknown; own: boolean };

/**
 * One student's own settings in their report. It says first what differs from the class (each with a button
 * back to the class's value), then folds every setting the teacher may change for this student. A change is
 * stamped as the student's latest, so their device takes it at its next sync.
 */
export function StudentSettings({
  classroomId,
  studentId,
  name,
  items,
  ownGroup = false,
}: {
  classroomId: string;
  studentId: string;
  name: string;
  items: StudentSettingView[];
  /** A reader in the teacher's own group (no classes): what they fall back to is the teacher's own settings. */
  ownGroup?: boolean;
}) {
  const t = useT();
  const own = (key: string) => (ownGroup ? `${key}Own` : key);
  const endpoint = `/api/v1/classrooms/${classroomId}/students/${studentId}/settings`;
  const [list, setList] = useState(items);
  // A control is drawn again (with the class's value) after "back to the class's setting".
  const [drawn, setDrawn] = useState<Record<string, number>>({});
  const [said, setSaid] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const label = (key: string) => t(`setting.${key}`);
  const shown = (s: StudentSettingView, v: unknown) =>
    s.type === "boolean"
      ? t(v === true ? "settings.on" : "settings.off")
      : s.type === "integer"
        ? t.num(Number(v))
        : t(`option.${String(v)}`);
  const change = (key: string, fn: (s: StudentSettingView) => StudentSettingView) =>
    setList((l) => l.map((s) => (s.key === key ? fn(s) : s)));

  const back = async (s: StudentSettingView) => {
    setSaid("");
    const r = await fetch(endpoint, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key: s.key, value: null }),
    }).catch(() => null);
    if (!r?.ok) return setSaid(t("report.failed"));
    change(s.key, (x) => ({ ...x, own: false, value: x.fromClass }));
    setDrawn((d) => ({ ...d, [s.key]: (d[s.key] ?? 0) + 1 }));
    setSaid(t(own("studentSettings.backDone"), { setting: label(s.key), value: shown(s, s.fromClass) }));
    // Its button is gone: the list's heading takes the focus, so the reader stays in the list.
    heading.current?.focus();
  };

  const differ = list.filter((s) => s.own && JSON.stringify(s.value) !== JSON.stringify(s.fromClass));
  return (
    <section className="nb-card nb-anim-rise nb-overflow-visible nb-stack" aria-labelledby="nb-student-settings">
      <h2 className="nb-h2 nb-m0" id="nb-student-settings" ref={heading} tabIndex={-1}>
        {t("studentSettings.title")}
      </h2>
      <p className="nb-muted nb-m0">{t(own("studentSettings.intro"), { name })}</p>
      {differ.length === 0 ? (
        <p className="nb-m0">{t(own("studentSettings.same"), { name })}</p>
      ) : (
        <ul className="nb-keylist">
          {differ.map((s) => (
            <li key={s.key} className="nb-spread">
              <span>
                {t(own("studentSettings.differs"), {
                  setting: label(s.key),
                  value: shown(s, s.value),
                  class: shown(s, s.fromClass),
                })}
              </span>
              <button
                type="button"
                className="nb-btn nb-btn-quiet nb-w-auto"
                aria-label={t(own("studentSettings.backFor"), { setting: label(s.key) })}
                onClick={() => void back(s)}
              >
                {t(own("studentSettings.back"))}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="nb-muted nb-m0" role="status">
        {said}
      </p>
      <details className="nb-details">
        <summary>{t("studentSettings.open", { name })}</summary>
        <div className="nb-settings-grid nb-settings-inner">
          {byGroup(list).map(({ group, items: here }) => (
            <div key={group} className="nb-settings-group">
              <h3 className="nb-h3 nb-m0">{t(`setting.group.${group}`)}</h3>
              {here.map((s) => (
                <SettingControl
                  key={`${s.key}:${drawn[s.key] ?? 0}`}
                  setting={s}
                  endpoint={endpoint}
                  nested
                  onSaved={(v) => change(s.key, (x) => ({ ...x, own: true, value: v }))}
                />
              ))}
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}
