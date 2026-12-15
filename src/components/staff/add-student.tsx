"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useT } from "@/components/app/app-data";

/**
 * "Add student" on the teacher's students page: a button that opens the form under its heading (which takes the
 * focus). The form stays open and empty for the next student, and says who was added.
 */
export function AddStudent({ groupId }: { groupId: string }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError(t("teacher.needName"));
    if (pin && !/^\d{4,6}$/.test(pin)) return setError(t("teacher.pinRule"));
    setBusy(true);
    setError(null);
    const r = await fetch(`/api/v1/classrooms/${groupId}/students`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ displayName: name, username, pin }),
    }).catch(() => null);
    setBusy(false);
    if (r?.status === 409) return setError(t("teacher.usernameTaken"));
    if (!r?.ok) return setError(t("admin.saveFailed", { error: r?.status ?? 0 }));
    setNote(t("teacher.added", { name: name.trim() }));
    setName("");
    setUsername("");
    setPin("");
    router.refresh();
  };

  return (
    <div className="nb-stack-sm nb-no-print">
      <button
        type="button"
        className="nb-btn nb-btn-soft nb-w-auto nb-self-start"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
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
    </div>
  );
}
