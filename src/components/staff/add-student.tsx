"use client";

import { Select } from "@/components/book/controls";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useT } from "@/components/app/app-data";

/**
 * "Add student" on the teacher's students page: a button that opens the form under its heading (which takes the
 * focus). A name is all it asks; a teacher with classes also picks the class (the one on screen first). No sign-in
 * name or PIN: the teacher reads with the student. The form stays open and empty for the next student, and says who
 * was added.
 */
export function AddStudent({
  groupId,
  classes = [],
  startOpen = false,
}: {
  groupId: string;
  classes?: { id: string; name: string }[];
  /** Open from the start (a teacher with no student yet): the form is the first thing to do. */
  startOpen?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  // The heading takes the focus when the button opens the form, not when the page opens with it open.
  const asked = useRef(false);
  const [name, setName] = useState("");
  const [target, setTarget] = useState(groupId);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open && asked.current) heading.current?.focus();
  }, [open]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError(t("teacher.needName"));
    setBusy(true);
    setError(null);
    const r = await fetch(`/api/v1/classrooms/${target}/students`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ displayName: name }),
    }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(t("admin.saveFailed", { error: r?.status ?? 0 }));
    setNote(t("teacher.added", { name: name.trim() }));
    setName("");
    router.refresh();
  };

  return (
    <div className="nb-stack-sm nb-no-print">
      <button
        type="button"
        className="nb-btn nb-btn-soft nb-w-auto nb-self-start"
        aria-expanded={open}
        onClick={() => {
          asked.current = true;
          setOpen(!open);
        }}
      >
        {t("teacher.addOption")}
      </button>
      <p className="nb-muted nb-m0" role="status">
        {note}
      </p>
      {open && (
        <form className="nb-students-panel" onSubmit={add} noValidate aria-labelledby="nb-add-student">
          <h3 className="nb-h3 nb-m0" id="nb-add-student" ref={heading} tabIndex={-1}>
            {t("teacher.addStudent")}
          </h3>
          <label className="nb-field">
            <span className="nb-label">{t("teacher.studentName")}</span>
            <input className="nb-input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </label>
          {classes.length > 1 && (
            <Select
              label={t("teacher.class")}
              value={target}
              options={classes.map((c) => ({ value: c.id, label: c.name }))}
              onChange={setTarget}
            />
          )}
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
    </div>
  );
}
