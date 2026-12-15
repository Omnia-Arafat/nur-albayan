"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useT } from "@/components/app/app-data";
import { Select } from "@/components/book/controls";

/**
 * At the end of a class student's report: moving them to another of the teacher's classes, and taking them out of
 * this class (asked once more first). Either goes back to the class's students, where the student is no longer.
 */
export function ManageStudent({
  classroomId,
  student,
  others,
}: {
  classroomId: string;
  student: { id: string; name: string };
  others: { id: string; name: string }[];
}) {
  const t = useT();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = `/api/v1/classrooms/${classroomId}/students/${student.id}`;
  const back = (to: string) => router.push(`${t.href("/teacher")}?class=${to}`);

  const move = async (to: string) => {
    const r = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ moveTo: to }),
    }).catch(() => null);
    if (!r?.ok) return setError(t("classes.failed"));
    back(to);
  };
  const remove = async () => {
    const r = await fetch(url, { method: "DELETE" }).catch(() => null);
    if (!r?.ok) return setError(t("classes.failed"));
    back(classroomId);
  };

  return (
    <section className="nb-card nb-stack nb-no-print" aria-labelledby="nb-manage-student">
      <h2 className="nb-h2 nb-m0" id="nb-manage-student">
        {t("teacher.manageStudent", { name: student.name })}
      </h2>
      {others.length > 0 && (
        <Select
          label={t("teacher.moveTo")}
          value=""
          options={[{ value: "", label: t("teacher.moveTo") }, ...others.map((c) => ({ value: c.id, label: c.name }))]}
          onChange={(to) => to && void move(to)}
        />
      )}
      {confirm ? (
        <div className="nb-stack-sm" role="group" aria-labelledby="nb-manage-confirm">
          <p className="nb-m0" id="nb-manage-confirm">
            {t("teacher.confirmRemove", { name: student.name })}
          </p>
          <div className="nb-row nb-wrap">
            <button
              type="button"
              className="nb-btn nb-btn-again nb-w-auto"
              // The question is said with the first button, which takes focus as it shows.
              autoFocus
              aria-describedby="nb-manage-confirm"
              onClick={() => void remove()}
            >
              {t("teacher.remove")}
            </button>
            <button type="button" className="nb-btn nb-btn-quiet" onClick={() => setConfirm(false)}>
              {t("teacher.cancel")}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="nb-btn nb-btn-quiet nb-btn-risk nb-w-auto nb-self-start"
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
    </section>
  );
}
