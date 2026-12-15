"use client";

import { useToolUse } from "@/components/app/usage";
import { useState } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { Select } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { useReadWith } from "@/components/screens/class-reading";

import { ClassPicker } from "./class-picker";

/**
 * A grading session: the teacher picks a student of the class and a page, and the page's lesson opens with that
 * student as the reader, with its challenge, games, quick cards and mistakes review. What they read goes to the
 * student's record, graded by the teacher, and the session ends with the teacher's note.
 */
export function TeacherGrade({
  classes,
  current,
  students,
  asked,
}: {
  classes: { id: string; name: string; students: number; own?: boolean }[];
  current: { id: string; name: string } | null;
  students: { id: string; name: string; reachedPage: number | null }[];
  /** A student the link names (from their report). */
  asked?: string;
}) {
  useToolUse("grade");
  const { lessons } = useApp();
  const t = useT();
  const readWith = useReadWith();
  const [studentId, setStudentId] = useState(students.find((s) => s.id === asked)?.id ?? students[0]?.id ?? "");
  const student = students.find((s) => s.id === studentId);
  const firstPage = lessons[0]?.bookPage ?? 1;
  const [page, setPage] = useState(String(student?.reachedPage ?? firstPage));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!current)
    return (
      <section className="nb-card">
        <h1 className="nb-h1">{t("grade.title")}</h1>
        <p className="nb-muted nb-m0">{t("teacher.noClass")}</p>
      </section>
    );

  const start = async () => {
    if (!student) return;
    setBusy(true);
    setFailed(false);
    const ok = await readWith(
      { classroomId: current.id, studentId: student.id, className: current.name },
      Number(page),
    );
    if (!ok) {
      setBusy(false);
      setFailed(true);
    }
  };

  return (
    <section className="nb-card nb-anim-rise nb-overflow-visible nb-grade-setup">
      <h1 className="nb-h1">{t("grade.title")}</h1>
      <p className="nb-sub">{t("grade.intro")}</p>
      <div className="nb-grid nb-grid-220">
        <ClassPicker classes={classes} current={current.id} />
        {students.length ? (
          <Select
            label={t("grade.student")}
            value={studentId}
            options={students.map((s) => ({ value: s.id, label: s.name }))}
            onChange={(id) => {
              setStudentId(id);
              setPage(String(students.find((s) => s.id === id)?.reachedPage ?? firstPage));
            }}
          />
        ) : (
          <p className="nb-muted nb-m0">{t("teacher.noStudents")}</p>
        )}
        <Select
          label={t("grade.page")}
          value={page}
          options={lessons.map((l) => ({
            value: String(l.bookPage),
            label: t("games.sourcePage", { page: l.bookPage, title: l.title }),
          }))}
          onChange={setPage}
        />
      </div>
      <button
        type="button"
        className="nb-btn nb-btn-ok nb-btn-big nb-self-start"
        disabled={!student || busy}
        onClick={() => void start()}
      >
        {t("grade.start")} <Icon name="forward" size={22} />
      </button>
      <p className="nb-m0" role="status">
        {busy ? t("grade.opening") : failed ? t("grade.openFailed") : ""}
      </p>
    </section>
  );
}
