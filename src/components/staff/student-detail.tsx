"use client";

import { PinInput } from "@/components/book/controls";
import { track } from "@/components/app/usage";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { studentPoints, useApp, useT } from "@/components/app/app-data";
import { duration } from "@/components/app/effort";
import { Avatar } from "@/components/app/header";
import { Icon } from "@/components/book/icon";
import { Meter, Tag, Kpis, PrintButton } from "@/components/book/parts";
import { Pill } from "@/components/book/word";
import type { StudentReport } from "@/modules/classroom/report";
import { ProgressCompare } from "@/components/app/records";
import type { HomeworkRow } from "@/modules/homework/shared";

import { useReadWith } from "@/components/screens/class-reading";
import { PresentButton } from "@/components/app/present-button";

import { NotesRecord } from "./note-box";
import { ManageStudent } from "./manage-student";
import { type StudentSettingView, StudentSettings } from "./student-settings";
import { HomeworkGroups } from "./teacher-homework";

/** Accuracy at or above this reads as on track (the same display threshold as the overview). */
const ON_TRACK = 0.8;

/** How many words to review the report shows before "show all": the rest would push everything else far down. */
const BANK_SHOWN = 6;

export function StudentDetail({
  report,
  homework,
  settings,
  ownGroup = false,
  others = [],
}: {
  report: StudentReport;
  homework: HomeworkRow[];
  settings: StudentSettingView[];
  /** A reader kept in the teacher's account (the teacher works without classes). */
  ownGroup?: boolean;
  /** The teacher's other classes, to move the student to (none for a reader kept in the account). */
  others?: { id: string; name: string }[];
}) {
  const t = useT();
  const { locale, catalog, lessons } = useApp();
  const router = useRouter();
  const { student, classroom } = report;
  const base = `/api/v1/classrooms/${classroom.id}/students/${student.id}`;
  const [confirm, setConfirm] = useState<string | null>(null);
  const [allBank, setAllBank] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [pinNote, setPinNote] = useState<string | null>(null);
  const [hwSaid, setHwSaid] = useState("");
  const readWith = useReadWith();
  const [opening, setOpening] = useState<"busy" | "failed" | null>(null);
  // A grading session opens on the page the student reached (or the book's first page).
  const startSession = async () => {
    setOpening("busy");
    const ok = await readWith(
      { classroomId: classroom.id, studentId: student.id, className: classroom.name },
      student.reachedPage ?? lessons[0]?.bookPage ?? 1,
    );
    if (!ok) setOpening("failed");
  };

  const date = new Intl.DateTimeFormat(`${locale.code}-u-nu-${locale.numberingSystem}`, {
    day: "numeric",
    month: "short",
  });
  const fullDate = new Intl.DateTimeFormat(`${locale.code}-u-nu-${locale.numberingSystem}`, { dateStyle: "long" });
  // The same total the learner sees in their header: lessons by the repeat policy, stars, and game points.
  const points = studentPoints(catalog, report.lessons, report.gamePoints);
  const maxStars = Math.max(0, ...(catalog.scoring?.stars ?? []).map((s) => s.stars));

  const act = async (url: string, init: RequestInit) => {
    setBusy(true);
    setError(null);
    const r = await fetch(url, init).catch(() => null);
    setBusy(false);
    setConfirm(null);
    if (!r?.ok) return setError(t("report.failed"));
    router.refresh();
  };
  const post = (url: string, data: unknown) =>
    act(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });

  const savePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinNote(null);
    if (!/^\d{4,6}$/.test(pin)) return setPinNote(t("teacher.pinRule"));
    const r = await fetch(base, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pin }),
    }).catch(() => null);
    setPinNote(t(r?.ok ? "report.pinSaved" : "report.failed"));
    if (r?.ok) setPin("");
  };

  const kpi = [
    {
      icon: "journey",
      pal: "sky",
      value: student.reachedPage ? t("lesson.pageTag", { page: student.reachedPage }) : t("teacher.noReading"),
      label: "report.reached",
    },
    {
      icon: "check",
      pal: "lime",
      value: student.accuracy == null ? "–" : t.pct(student.accuracy),
      label: "report.accuracy",
    },
    { icon: "star", pal: "yellow", value: t.num(points), label: "report.points" },
    { icon: "box", pal: "pink", value: t.num(report.bank.length), label: "report.bank" },
    { icon: "crown", pal: "lavender", value: t.num(report.mastered), label: "report.mastered" },
    { icon: "timer", pal: "peach", value: duration(t, report.effort.seconds), label: "report.readingTime" },
    { icon: "book", pal: "mint", value: t.num(report.effort.words), label: "report.wordsRead" },
  ];

  return (
    <div className="nb-report">
      <p className="nb-print-only nb-muted nb-m0">
        {t("report.printedOn", { name: student.name, class: classroom.name, date: fullDate.format(new Date()) })}
      </p>
      <div className="nb-cols nb-staff-cols">
        <div className="nb-col-main">
          <section className="nb-card nb-anim-rise">
            <div className="nb-spread nb-no-print">
              <Link href={`${t.href("/teacher")}?class=${classroom.id}`} className="nb-btn nb-btn-quiet">
                <Icon name="back" size={20} tone="lavender" /> {t("report.back")}
              </Link>
              <span className="nb-row nb-row-btns">
                <button
                  type="button"
                  className="nb-btn nb-btn-ok nb-w-auto"
                  disabled={opening === "busy"}
                  onClick={() => void startSession()}
                >
                  <Icon name="check" size={22} colours={{ fill: "color.surface", line: "color.surface" }} />{" "}
                  {t("report.startSession")}
                </button>
                <PrintButton icon="book" label={t("report.print")} onPrint={() => track("reportPrint")} />
                <PresentButton />
              </span>
            </div>
            <p className="nb-m0 nb-no-print" role="status">
              {opening === "busy" ? t("grade.opening") : opening === "failed" ? t("grade.openFailed") : ""}
            </p>
            <div className="nb-row nb-center-y nb-report-who">
              <Avatar profile={{ avatar: student.avatar, colorTokenKey: student.colorTokenKey }} />
              <div>
                <h1 className="nb-h1 nb-m0">{student.name}</h1>
                <p className="nb-muted nb-m0">
                  <bdi>{classroom.name}</bdi>
                  {student.username && (
                    <>
                      <span className="nb-adult">
                        {" · "}
                        <span dir="ltr">{student.username}</span>
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>
            <Kpis layout="six" items={kpi.map((k) => ({ ...k, label: t(k.label) }))} />
          </section>

          <section className="nb-card nb-anim-rise nb-stack-lg" aria-labelledby="nb-hw-of">
            <div className="nb-stack">
              <h2 className="nb-h2 nb-m0" id="nb-hw-of">
                {t("homework.ofStudent")}
              </h2>
              <p className="nb-muted nb-m0">{t("homework.byName")}</p>
              <p className="nb-muted nb-m0 nb-no-print" role="status">
                {hwSaid}
              </p>
            </div>
            {homework.length === 0 ? (
              <p className="nb-m0">{t("homework.noneFor")}</p>
            ) : (
              <HomeworkGroups rows={homework} student level={3} onSaid={setHwSaid} />
            )}
          </section>

          <div className="nb-no-print nb-adult">
            <StudentSettings
              classroomId={classroom.id}
              studentId={student.id}
              name={student.name}
              items={settings}
              ownGroup={ownGroup}
            />
          </div>

          <section className="nb-card nb-anim-rise">
            <h2 className="nb-h2">{t("report.lessons")}</h2>
            {error && (
              <p className="nb-error nb-m0" role="alert">
                {error}
              </p>
            )}
            {report.lessons.length ? (
              <table className="nb-table nb-table-wide nb-table-stack">
                <thead>
                  <tr>
                    <th>{t("report.colPage")}</th>
                    <th>{t("report.colStars")}</th>
                    <th>{t("report.accuracy")}</th>
                    <th>{t("report.colTimes")}</th>
                    <th>{t("report.colLast")}</th>
                    <th className="nb-no-print">
                      <span className="nb-sr">{t("report.reset")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.lessons.map((l) => (
                    <tr key={l.lessonId}>
                      <td>
                        <span className="nb-report-page">
                          <b>{t("lesson.pageTag", { page: l.bookPage })}</b>
                          {l.title && <span className="nb-muted nb-small">{l.title}</span>}
                        </span>
                      </td>
                      <td data-label={t("report.colStars")}>
                        <span
                          className="nb-row nb-nowrap"
                          role="img"
                          aria-label={`${t.num(l.stars)} / ${t.num(maxStars)}`}
                        >
                          {Array.from({ length: maxStars }, (_, i) => (
                            <Icon key={i} name="star" size={18} tone={i < l.stars ? undefined : "gray"} />
                          ))}
                        </span>
                      </td>
                      <td data-label={t("report.accuracy")}>
                        <span className="nb-row nb-nowrap nb-center-y nb-meter-cell">
                          <Meter
                            value={l.accuracy}
                            palette={l.accuracy >= ON_TRACK ? "lime" : "salmon"}
                            label={t("report.accuracy")}
                          />
                          {t.pct(l.accuracy)}
                        </span>
                      </td>
                      <td data-label={t("report.colTimes")}>{t.num(l.completedCount)}</td>
                      <td data-label={t("report.colLast")}>
                        {l.lastStudiedAt ? date.format(new Date(l.lastStudiedAt)) : "–"}
                      </td>
                      <td className="nb-no-print nb-report-act">
                        {confirm === l.lessonId ? (
                          <span className="nb-report-confirm">
                            <span className="nb-small">
                              {t("report.confirmReset", { page: l.bookPage, name: student.name })}
                            </span>
                            <span className="nb-row nb-nowrap">
                              <button
                                type="button"
                                className="nb-btn nb-btn-again nb-w-auto"
                                disabled={busy}
                                onClick={() => act(`${base}/lessons/${l.lessonId}`, { method: "DELETE" })}
                              >
                                {t("report.yes")}
                              </button>
                              <button type="button" className="nb-btn nb-btn-quiet" onClick={() => setConfirm(null)}>
                                {t("teacher.cancel")}
                              </button>
                            </span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="nb-btn nb-btn-quiet nb-btn-risk"
                            onClick={() => setConfirm(l.lessonId)}
                          >
                            {t("report.reset")}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="nb-muted nb-m0">{t("report.noLessons")}</p>
            )}
          </section>

          <ProgressCompare log={report.log} />

          <section className="nb-card nb-anim-rise">
            <h2 className="nb-h2">{t("report.days", { n: 14 })}</h2>
            {report.days.length ? (
              <ul className="nb-plain nb-report-days">
                {report.days.map((d) => (
                  <li key={d.day}>
                    <b>{date.format(new Date(`${d.day}T12:00:00`))}</b>
                    <span className="nb-muted nb-small">
                      {t("report.dayLine", { reads: d.reads, pct: t.pct(d.reads ? d.correct / d.reads : 0) })}
                      {d.byTeacher > 0 && ` · ${t("report.byTeacher", { n: d.byTeacher })}`}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="nb-muted nb-m0">{t("report.noDays", { n: 14 })}</p>
            )}
          </section>

          <section className="nb-card nb-anim-rise nb-overflow-visible nb-adult">
            <h2 className="nb-h2">{t("notes.record")}</h2>
            <NotesRecord classroomId={classroom.id} studentId={student.id} />
          </section>
        </div>

        <aside className="nb-col-side">
          <section className="nb-card nb-anim-rise">
            <div className="nb-spread">
              <h2 className="nb-h2">{t("report.bank")}</h2>
              <Tag palette={report.bank.length > 8 ? "salmon" : "gray"}>{t.num(report.bank.length)}</Tag>
            </div>
            {report.bank.length ? (
              <>
                <ul className="nb-plain nb-report-bank">
                  {report.bank.map((w, i) => (
                    // The first words on screen, all of them in print and once asked for.
                    <li key={w.itemId} className={!allBank && i >= BANK_SHOWN ? "nb-print-only" : undefined}>
                      <Pill segments={w.segments} script={w.script} card={w.card} palette="pink" size={24} />
                      <span className="nb-muted nb-small">
                        {t("lesson.pageTag", { page: w.bookPage })} · {t("report.missN", { n: w.missCount })}
                      </span>
                      <button
                        type="button"
                        className="nb-btn nb-btn-quiet nb-no-print"
                        disabled={busy}
                        aria-label={t("report.learnedFor", { name: student.name })}
                        onClick={() => post(`${base}/mistakes`, { itemId: w.itemId })}
                      >
                        <Icon name="check" size={20} tone="lime" /> {t("report.learned")}
                      </button>
                    </li>
                  ))}
                </ul>
                {!allBank && report.bank.length > BANK_SHOWN && (
                  <button type="button" className="nb-btn nb-btn-quiet nb-no-print" onClick={() => setAllBank(true)}>
                    {t("report.showAll", { n: t.num(report.bank.length) })}
                  </button>
                )}
                <div className="nb-no-print">
                  {confirm === "bank" ? (
                    <div className="nb-report-confirm">
                      <span className="nb-small">{t("report.confirmAll", { n: report.bank.length })}</span>
                      <span className="nb-row nb-nowrap">
                        <button
                          type="button"
                          className="nb-btn nb-btn-ok nb-w-auto"
                          disabled={busy}
                          onClick={() => post(`${base}/mistakes`, {})}
                        >
                          {t("report.yes")}
                        </button>
                        <button type="button" className="nb-btn nb-btn-quiet" onClick={() => setConfirm(null)}>
                          {t("teacher.cancel")}
                        </button>
                      </span>
                    </div>
                  ) : (
                    <button type="button" className="nb-btn nb-btn-soft" onClick={() => setConfirm("bank")}>
                      {t("report.allLearned")}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <p className="nb-muted nb-m0">{t("report.noBank")}</p>
            )}
          </section>

          {student.username && (
            <form className="nb-card nb-anim-rise nb-no-print nb-adult" onSubmit={savePin} noValidate>
              <h2 className="nb-h2">{t("report.newPin")}</h2>
              <p className="nb-muted nb-small nb-m0">{t("report.pinHelp")}</p>
              <label className="nb-field">
                <span className="nb-label">{t("report.pinLabel")}</span>
                <PinInput value={pin} onChange={setPin} />
              </label>
              {pinNote && (
                <p className="nb-muted nb-m0" role="status">
                  {pinNote}
                </p>
              )}
              <button type="submit" className="nb-btn nb-btn-ok">
                {t("report.savePin")}
              </button>
            </form>
          )}
          {!ownGroup && (
            <div className="nb-adult">
              <ManageStudent classroomId={classroom.id} student={student} others={others} />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
