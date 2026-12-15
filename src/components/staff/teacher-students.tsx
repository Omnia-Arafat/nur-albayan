"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useT } from "@/components/app/app-data";
import { Avatar } from "@/components/app/header";
import { Select } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import type { StudentRow } from "@/modules/classroom/service";

import { ClassPicker } from "./class-picker";

/** The combo box's value for the add form (never a student id). */
const ADD = "+add";

/**
 * The class's students as one combo box: choosing a student shows what can be done with them (their report,
 * moving them to another class, removing them); choosing "Add student" shows the form for a new one. Focus moves
 * to the part that opens, under its heading, so a screen reader hears what was chosen and lands on it.
 */
export function TeacherStudents({
  classes,
  current,
  students,
}: {
  classes: { id: string; name: string; students: number; own?: boolean }[];
  current: string | null;
  students: StudentRow[];
}) {
  const t = useT();
  const router = useRouter();
  const [picked, setPicked] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // A student moved or removed is gone from the list: the choice falls back to nothing chosen.
  const chosen = picked === ADD || students.some((st) => st.id === picked) ? picked : "";
  const student = students.find((st) => st.id === chosen);
  const [focusOn, setFocusOn] = useState(0);
  useEffect(() => {
    if (focusOn) heading.current?.focus();
  }, [focusOn]);

  // A teacher's own readers are in no class: none to move to, and they stay in the teacher's account.
  const own = classes.some((c) => c.own);
  if (!current)
    return (
      <section className="nb-card">
        <h1 className="nb-h1">{t("staff.students")}</h1>
        <p className="nb-muted nb-m0">{t("teacher.noClass")}</p>
        <Link href={t.href("/teacher/classes")} className="nb-btn nb-btn-ok nb-w-auto nb-self-start">
          <Icon name="grid-3" size={22} /> {t("classes.manage")}
        </Link>
      </section>
    );

  const pick = (v: string) => {
    setPicked(v);
    setConfirm(false);
    setError(null);
    setNote(null);
    if (v) setFocusOn((n) => n + 1);
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError(t("teacher.needName"));
    if (pin && !/^\d{4,6}$/.test(pin)) return setError(t("teacher.pinRule"));
    setBusy(true);
    setError(null);
    const r = await fetch(`/api/v1/classrooms/${current}/students`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ displayName: name, username, pin }),
    });
    setBusy(false);
    if (r.status === 409) return setError(t("teacher.usernameTaken"));
    if (!r.ok) return setError(t("admin.saveFailed", { error: r.status }));
    // The form stays open and empty for the next student; the reader hears who was added.
    setNote(t("teacher.added", { name: name.trim() }));
    setName("");
    setUsername("");
    setPin("");
    router.refresh();
  };
  const others = classes.filter((c) => c.id !== current);
  const move = async (id: string, to: string) => {
    const r = await fetch(`/api/v1/classrooms/${current}/students/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ moveTo: to }),
    }).catch(() => null);
    if (!r?.ok) return setError(t("classes.failed"));
    setError(null);
    setPicked("");
    setNote(t("teacher.moved", { name: others.find((c) => c.id === to)?.name ?? "" }));
    router.refresh();
  };
  const remove = async (id: string, who: string) => {
    const r = await fetch(`/api/v1/classrooms/${current}/students/${id}`, { method: "DELETE" }).catch(() => null);
    if (!r?.ok) return setError(t("classes.failed"));
    setConfirm(false);
    setPicked("");
    setNote(t("teacher.removed", { name: who }));
    router.refresh();
  };

  return (
    <section className="nb-card nb-anim-rise nb-overflow-visible nb-students">
      <div className="nb-teacher-top">
        <h1 className="nb-h1">{t("staff.students")}</h1>
        <ClassPicker classes={classes} current={current} />
      </div>
      <p className="nb-muted nb-m0">
        {students.length
          ? t(own ? "teacher.pickHintOwn" : "teacher.pickHint")
          : t(own ? "teacher.noReaders" : "teacher.noStudents")}
      </p>
      <Select
        label={t(own ? "teacher.myReaders" : "teacher.pickStudent")}
        value={chosen}
        options={[
          { value: "", label: t("teacher.pickPrompt") },
          { value: ADD, label: t("teacher.addOption") },
          ...students.map((st) => ({ value: st.id, label: st.username ? `${st.name} (${st.username})` : st.name })),
        ]}
        onChange={pick}
      />
      {/* What was done last: said by the screen reader, and seen. */}
      <p className="nb-muted nb-m0" role="status">
        {note ?? ""}
      </p>

      {chosen === ADD && (
        <form className="nb-students-panel" onSubmit={add} noValidate aria-labelledby="nb-students-heading">
          <h2 className="nb-h2" id="nb-students-heading" ref={heading} tabIndex={-1}>
            {t("teacher.addStudent")}
          </h2>
          <label className="nb-field">
            <span className="nb-label">{t("teacher.studentName")}</span>
            <input className="nb-input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="nb-field">
            <span className="nb-label">{t("teacher.username")}</span>
            <input
              className="nb-input"
              dir="ltr"
              autoComplete="off"
              value={username}
              maxLength={24}
              onChange={(e) => setUsername(e.target.value.replace(/[^a-z0-9._-]/gi, ""))}
            />
          </label>
          <label className="nb-field">
            <span className="nb-label">{t("teacher.pin")}</span>
            <input
              className="nb-input"
              dir="ltr"
              inputMode="numeric"
              autoComplete="off"
              value={pin}
              maxLength={6}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            />
          </label>
          {error && (
            <p className="nb-error nb-m0" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="nb-btn nb-btn-ok nb-w-auto nb-self-start" disabled={busy}>
            {t("teacher.add")}
          </button>
        </form>
      )}

      {student && (
        <div className="nb-students-panel" role="group" aria-labelledby="nb-students-heading">
          <div className="nb-row nb-center-y">
            <Avatar profile={{ avatar: student.avatar, colorTokenKey: student.colorTokenKey }} />
            <h2 className="nb-h2 nb-m0" id="nb-students-heading" ref={heading} tabIndex={-1}>
              {student.name}
            </h2>
            {student.username && (
              <span className="nb-muted nb-small" dir="ltr">
                {student.username}
              </span>
            )}
          </div>
          <Link
            href={t.href(`/teacher/students/${student.id}?class=${current}`)}
            className="nb-btn nb-btn-soft nb-w-auto nb-self-start"
          >
            {t("report.open", { name: student.name })}
          </Link>
          {others.length > 0 && (
            <Select
              label={t("teacher.moveTo")}
              value=""
              options={[
                { value: "", label: t("teacher.moveTo") },
                ...others.map((c) => ({ value: c.id, label: c.name })),
              ]}
              onChange={(to) => to && void move(student.id, to)}
            />
          )}
          {own ? null : confirm ? (
            <div className="nb-stack-sm" role="group" aria-labelledby="nb-students-confirm">
              <p className="nb-m0" id="nb-students-confirm">
                {t("teacher.confirmRemove", { name: student.name })}
              </p>
              <div className="nb-row nb-wrap">
                <button
                  type="button"
                  className="nb-btn nb-btn-again nb-w-auto"
                  // The question is said with the first button, which takes focus as it shows.
                  autoFocus
                  aria-describedby="nb-students-confirm"
                  onClick={() => remove(student.id, student.name)}
                >
                  {t("teacher.remove")}
                </button>
                <button
                  type="button"
                  className="nb-btn nb-btn-quiet"
                  onClick={() => {
                    setConfirm(false);
                    setFocusOn((n) => n + 1);
                  }}
                >
                  {t("teacher.cancel")}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="nb-btn nb-btn-quiet nb-w-auto nb-self-start"
              aria-label={t("teacher.confirmRemove", { name: student.name })}
              onClick={() => setConfirm(true)}
            >
              {t("teacher.remove")}
            </button>
          )}
          {error && (
            <p className="nb-error nb-m0" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
