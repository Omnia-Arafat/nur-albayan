"use client";

import { track } from "@/components/app/usage";
import Link from "next/link";
import { useState } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { useReadWith } from "@/components/screens/class-reading";
import { Leaderboard } from "@/components/app/leaderboard";
import { Avatar } from "@/components/app/header";
import { Icon } from "@/components/book/icon";
import { Meter, Tag } from "@/components/book/parts";
import { Pill, pillVars } from "@/components/book/word";
import type { LeaderRow } from "@/modules/classroom/leaderboard";
import type { Overview } from "@/modules/classroom/service";

import { AddStudent } from "./add-student";
import { ClassPicker } from "./class-picker";
import type { TeacherNotice } from "@/modules/teachers/shared";

import { TeacherInbox } from "./teacher-notices";

/** Students whose accuracy is at or above this read as on track (a display threshold, not scoring). */
const ON_TRACK = 0.8;

export function TeacherOverview({
  classes,
  overview,
  leaders,
  notices,
}: {
  classes: { id: string; name: string; students: number; own?: boolean }[];
  overview: Overview | null;
  leaders: LeaderRow[] | null;
  notices: TeacherNotice[];
}) {
  const t = useT();
  const { lessons } = useApp();
  const readWith = useReadWith();
  const [opening, setOpening] = useState<"busy" | "failed" | null>(null);
  if (!overview)
    return (
      <section className="nb-card">
        <h1 className="nb-h1">{t("staff.myStudents")}</h1>
        <p className="nb-muted nb-m0">{t("teacher.noClass")}</p>
        <Link href={t.href("/teacher/classes")} className="nb-btn nb-btn-ok nb-w-auto nb-self-start">
          <Icon name="grid-3" size={22} /> {t("classes.manage")}
        </Link>
      </section>
    );
  const { kpis, students, hardest, classroom } = overview;
  // A teacher who works without classes sees their own readers: no class to print or to set.
  const own = classes.some((c) => c.own);
  // A grading session opens on the page the student reached (or the book's first page), with them as the reader.
  const grade = async (st: { id: string; reachedPage: number | null }) => {
    setOpening("busy");
    const ok = await readWith(
      { classroomId: classroom.id, studentId: st.id, className: classroom.name },
      st.reachedPage ?? lessons[0]?.bookPage ?? 1,
    );
    if (!ok) setOpening("failed");
  };
  const kpi = [
    {
      icon: "check",
      pal: "lime",
      value: kpis.accuracy == null ? "–" : t.pct(kpis.accuracy),
      label: "teacher.kpiAccuracy",
    },
    { icon: "book", pal: "sky", value: t.num(kpis.lessonsDone), label: "teacher.kpiLessons" },
    { icon: "box", pal: "salmon", value: t.num(kpis.bankWords), label: "teacher.kpiBank" },
    { icon: "candle", pal: "yellow", value: t.num(kpis.readToday), label: "teacher.kpiToday" },
  ];
  return (
    <div className="nb-cols nb-staff-cols">
      <div className="nb-col-main">
        <section className="nb-card nb-anim-rise nb-overflow-visible">
          <div className="nb-teacher-top">
            <div>
              <h1 className="nb-h1">{t("staff.myStudents")}</h1>
              <p className="nb-muted nb-m0">
                {t("teacher.lastDays", { n: t.num(overview.days) })}
                {classroom.joinCode && <> · {t("teacher.joinCode", { code: classroom.joinCode })}</>}
              </p>
            </div>
            <span className="nb-row nb-center-y nb-no-print">
              <ClassPicker classes={classes} current={classroom.id} />
              <button
                type="button"
                className="nb-btn nb-btn-soft nb-w-auto"
                onClick={() => {
                  track("reportPrint");
                  window.print();
                }}
              >
                <Icon name="book" size={22} /> {t(own ? "teacher.printReaders" : "teacher.print")}
              </button>
            </span>
          </div>
          <div className="nb-grid nb-kpis nb-kpis-4">
            {kpi.map((k) => (
              <div key={k.label} className="nb-kpi" style={pillVars(k.pal)}>
                <Icon name={k.icon} size={30} tone={k.pal} />
                <b>{k.value}</b>
                <span>{t(k.label)}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="nb-card nb-anim-rise">
          <div className="nb-spread">
            <h2 className="nb-h2">{t("staff.students")}</h2>
          </div>
          <AddStudent groupId={classroom.id} />
          <p className="nb-m0 nb-no-print" role="status">
            {opening === "busy" ? t("grade.opening") : opening === "failed" ? t("grade.openFailed") : ""}
          </p>
          {students.length ? (
            <div className="nb-scroll-x">
              <table className="nb-table nb-table-wide nb-table-stack">
                <thead>
                  <tr>
                    <th>{t("teacher.colStudent")}</th>
                    <th>{t("teacher.colReached")}</th>
                    <th>{t("teacher.colAccuracy")}</th>
                    <th>{t("teacher.colBank")}</th>
                    <th className="nb-no-print">{t("teacher.colSession")}</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((st) => (
                    <tr key={st.id}>
                      <td>
                        <span className="nb-row nb-nowrap nb-center-y">
                          <Avatar profile={{ avatar: st.avatar, colorTokenKey: st.colorTokenKey }} />
                          <Link
                            href={t.href(`/teacher/students/${st.id}?class=${classroom.id}`)}
                            className="nb-link-strong"
                            aria-label={t("report.open", { name: st.name })}
                          >
                            {st.name}
                          </Link>
                        </span>
                      </td>
                      <td data-label={t("teacher.colReached")}>
                        {st.reachedPage ? t("lesson.pageTag", { page: st.reachedPage }) : t("teacher.noReading")}
                      </td>
                      <td data-label={t("teacher.colAccuracy")}>
                        {st.accuracy == null ? (
                          "–"
                        ) : (
                          <span className="nb-row nb-nowrap nb-center-y nb-meter-cell">
                            <Meter
                              value={st.accuracy}
                              palette={st.accuracy >= ON_TRACK ? "lime" : "salmon"}
                              label={t("teacher.colAccuracy")}
                            />
                            {t.pct(st.accuracy)}
                          </span>
                        )}
                      </td>
                      <td data-label={t("teacher.colBank")}>
                        <Tag palette={st.bankCount > 8 ? "salmon" : "gray"}>{t.num(st.bankCount)}</Tag>
                      </td>
                      <td className="nb-no-print">
                        <button
                          type="button"
                          className="nb-btn nb-btn-soft nb-w-auto nb-nowrap-text"
                          aria-label={t("teacher.gradeWith", { name: st.name })}
                          disabled={opening === "busy"}
                          onClick={() => void grade(st)}
                        >
                          <Icon name="check" size={20} /> {t("teacher.gradeShort")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="nb-muted nb-m0">{t("teacher.noStudents")}</p>
          )}
        </section>
      </div>
      <aside className="nb-col-side">
        <section className="nb-card">
          <h2 className="nb-h2">{t("teacher.hardest")}</h2>
          {hardest.length ? (
            <div className="nb-hard">
              {hardest.map((h) => (
                <div key={h.itemId} className="nb-spread nb-nowrap">
                  <Pill segments={h.segments} script={h.script} card={h.card} palette="pink" size={24} />
                  <span className="nb-muted nb-nowrap-text">{t("teacher.nStudents", { n: t.num(h.students) })}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="nb-muted nb-m0">{t("teacher.noHard")}</p>
          )}
        </section>
        <TeacherInbox notices={notices} embedded />
        {leaders && <Leaderboard title={t("leaders.title")} rows={leaders} />}
        <Link
          href={`${t.href("/teacher/settings")}?class=${classroom.id}`}
          className="nb-btn nb-btn-soft nb-w-auto nb-self-start nb-no-print"
        >
          <Icon name="settings" size={22} /> {t(own ? "staff.settings" : "teacher.classSettings")}
        </Link>
      </aside>
    </div>
  );
}
