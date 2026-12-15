"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { useMe } from "@/components/app/account";
import { useT } from "@/components/app/app-data";
import { type BoardState, openBoard, useBoardSender } from "@/components/app/board";
import { readWithStudent } from "@/components/app/sync";
import { Icon } from "@/components/book/icon";
import { NoteBox } from "@/components/staff/note-box";
import { active, type CardRead, type LocalProfile } from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

export type Room = NonNullable<LocalProfile["room"]>;

/** The class student the teacher reads with on this device, or null for any other reader. */
export function useClassReader(): { room: Room; name: string } | null {
  const me = active(useDevice());
  return me?.room ? { room: me.room, name: me.name } : null;
}

/** Said above the lesson while a teacher reads with a class student: whose record it goes to, and the board. */
export function ClassReadingBanner({ room, name }: { room: Room; name: string }) {
  const t = useT();
  return (
    <div className="nb-card nb-class-reading" role="note">
      <p className="nb-m0">
        <b>{t("classReading.with", { name, class: room.className })}</b> {t("classReading.saved")}
      </p>
      <button type="button" className="nb-btn nb-btn-quiet nb-w-auto" onClick={() => openBoard(t.href("/board"))}>
        <Icon name="columns" size={20} tone="lavender" /> {t("board.open")}
      </button>
    </div>
  );
}

/** Keeps an open board window showing the card being read (re-sent only when what it shows changes). */
export function ClassBoard({ state }: { state: BoardState | null }) {
  const key = JSON.stringify(state);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stable = useMemo(() => state, [key]);
  useBoardSender(stable);
  return null;
}

/**
 * The end of a session read with a class student: saved to the student's record as graded by the teacher (once),
 * then the teacher's note on this page. The student's progress itself follows with the device's sync.
 */
export function ClassSessionEnd({
  room,
  name,
  bookPage,
  reads,
}: {
  room: Room;
  name: string;
  bookPage: number;
  reads: CardRead[];
}) {
  const t = useT();
  const [state, setState] = useState<"saving" | "saved" | "failed">("saving");
  const id = useRef(crypto.randomUUID());
  const save = async () => {
    setState("saving");
    const r = await fetch(`/api/v1/classrooms/${room.classroomId}/sessions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        studentId: room.studentId,
        bookPage,
        clientSessionId: id.current,
        reads: reads.map((x) => ({
          itemId: x.itemId,
          result: x.result === "correct" ? "correct" : "wrong",
          cardTypeKey: x.cardTypeKey,
          timedOut: x.timedOut,
          noPenalty: x.noPenalty,
        })),
      }),
    }).catch(() => null);
    setState(r?.ok ? "saved" : "failed");
  };
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current || !reads.length) return;
    sent.current = true;
    void save();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section className="nb-card nb-stack" aria-labelledby="nb-class-end">
      <h2 className="nb-h2 nb-m0" id="nb-class-end">
        {t("notes.title")}
      </h2>
      <p className="nb-m0" role="status">
        {state === "saving" ? t("grade.saving") : state === "saved" ? t("grade.saved", { name }) : t("grade.failed")}
      </p>
      {state === "failed" && (
        <button type="button" className="nb-btn nb-btn-ok nb-w-auto nb-self-start" onClick={() => void save()}>
          {t("admin.save")}
        </button>
      )}
      <NoteBox classroomId={room.classroomId} studentId={room.studentId} bookPage={bookPage} />
    </section>
  );
}

/**
 * Opens a page's lesson with a class student as the reader on this device (their record comes from the class), for
 * a grading session. Returns false when the class does not answer.
 */
export function useReadWith() {
  const t = useT();
  const router = useRouter();
  return async (room: Room, page: number) => {
    if (!(await readWithStudent(room))) return false;
    router.push(t.href(`/cards/${page}`));
    return true;
  };
}

export type ClassStudent = Room & { name: string };

/** The students of a signed-in teacher's classes, to read with on this device (empty for anyone else). */
export function useClassStudents(): ClassStudent[] {
  const staff = useMe().me?.viewer?.staff === true;
  const [list, setList] = useState<ClassStudent[]>([]);
  useEffect(() => {
    if (!staff) return;
    let live = true;
    void (async () => {
      const r = await fetch("/api/v1/classrooms", { cache: "no-store" }).catch(() => null);
      if (!r?.ok) return;
      const classes = (await r.json()) as { id: string; name: string }[];
      const all = await Promise.all(
        classes.map(async (c) => {
          const s = await fetch(`/api/v1/classrooms/${c.id}/students`, { cache: "no-store" }).catch(() => null);
          const rows = s?.ok ? ((await s.json()) as { id: string; name: string }[]) : [];
          return rows.map((x) => ({ classroomId: c.id, className: c.name, studentId: x.id, name: x.name }));
        }),
      );
      if (live) setList(all.flat());
    })();
    return () => {
      live = false;
    };
  }, [staff]);
  return list;
}
