"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useMe } from "@/components/app/account";
import { useT } from "@/components/app/app-data";
import { readWithStudent } from "@/components/app/sync";
import { NoteBox } from "@/components/staff/note-box";
import {
  active,
  type CardRead,
  type LocalProfile,
} from "@/modules/progress/local";
import { useDevice } from "@/modules/progress/store";

export type Room = NonNullable<LocalProfile["room"]>;

let keptIds: { group: string; ids: Promise<Set<string>> } | null = null;
/** The readers in a teacher's own group (asked once a page). */
const keptIn = (group: string) => {
  if (keptIds?.group !== group)
    keptIds = {
      group,
      ids: fetch(`/api/v1/classrooms/${group}/students`, { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<{ id: string }[]>) : []))
        .then((rows) => new Set(rows.map((r) => r.id)))
        .catch(() => new Set<string>()),
    };
  return keptIds.ids;
};

/**
 * The student the teacher reads with on this device: a class student, or (for a teacher who works without classes)
 * a reader kept in their account. Null for any other reader.
 */
export function useClassReader(): {
  room: Room;
  name: string;
  own: boolean;
} | null {
  const t = useT();
  const me = active(useDevice());
  const group = useMe().me?.viewer?.ownGroup ?? null;
  const studentId = !me?.room && group ? (me?.link?.studentId ?? null) : null;
  const [kept, setKept] = useState<string | null>(null);
  useEffect(() => {
    if (!group || !studentId) return;
    let live = true;
    void keptIn(group).then(
      (ids) => live && setKept(ids.has(studentId) ? studentId : null),
    );
    return () => {
      live = false;
    };
  }, [group, studentId]);
  if (me?.room) return { room: me.room, name: me.name, own: false };
  if (me && group && studentId && kept === studentId)
    return {
      room: {
        classroomId: group,
        studentId,
        className: t("teacher.myReaders"),
      },
      name: me.name,
      own: true,
    };
  return null;
}

/** Said above the lesson while a teacher reads with a student: whose record it goes to. */
export function ClassReadingBanner({
  room,
  name,
  own,
}: {
  room: Room;
  name: string;
  own: boolean;
}) {
  const t = useT();
  return (
    <div className="nb-card nb-class-reading" role="note">
      <p className="nb-m0">
        <b>
          {own
            ? t("classReading.withOwn", { name })
            : t("classReading.with", { name, class: room.className })}
        </b>{" "}
        {t("classReading.saved")}
      </p>
    </div>
  );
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
        {state === "saving"
          ? t("grade.saving")
          : state === "saved"
            ? t("grade.saved", { name })
            : t("grade.failed")}
      </p>
      {state === "failed" && (
        <button
          type="button"
          className="nb-btn nb-btn-ok nb-w-auto nb-self-start"
          onClick={() => void save()}
        >
          {t("admin.save")}
        </button>
      )}
      <NoteBox
        classroomId={room.classroomId}
        studentId={room.studentId}
        bookPage={bookPage}
      />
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
  const own = useMe().me?.viewer?.ownGroup;
  return async (room: Room, page: number) => {
    if (!(await readWithStudent(room, room.classroomId === own))) return false;
    router.push(t.href(`/cards/${page}`));
    return true;
  };
}

export type ClassStudent = Room & { name: string };

/** How long the class lists are kept before they are asked again (a student added meanwhile then shows up). */
const HOLD_MS = 60_000;
let held: { at: number; list: Promise<ClassStudent[]> } | null = null;

async function askClassStudents(): Promise<ClassStudent[]> {
  const r = await fetch("/api/v1/classrooms", { cache: "no-store" }).catch(
    () => null,
  );
  if (!r?.ok) return [];
  const classes = (await r.json()) as { id: string; name: string }[];
  const all = await Promise.all(
    classes.map(async (c) => {
      const s = await fetch(`/api/v1/classrooms/${c.id}/students`, {
        cache: "no-store",
      }).catch(() => null);
      const rows = s?.ok
        ? ((await s.json()) as { id: string; name: string }[])
        : [];
      return rows.map((x) => ({
        classroomId: c.id,
        className: c.name,
        studentId: x.id,
        name: x.name,
      }));
    }),
  );
  return all.flat();
}

/** Drops the held class lists (on signing out). */
export const forgetClassStudents = () => {
  held = null;
};

/**
 * The students of a signed-in teacher's classes, to read with on this device (empty for anyone else). Asked once
 * for every part of the screen that wants them, and kept a minute.
 */
export function useClassStudents(): ClassStudent[] {
  const viewer = useMe().me?.viewer;
  // Without classes, the teacher's readers are on the device already, as readers of their own.
  const staff = viewer?.staff === true && !viewer.ownGroup;
  const [list, setList] = useState<ClassStudent[]>([]);
  useEffect(() => {
    if (!staff) return;
    let live = true;
    if (!held || Date.now() - held.at > HOLD_MS)
      held = { at: Date.now(), list: askClassStudents() };
    void held.list.then((l) => live && setList(l));
    return () => {
      live = false;
    };
  }, [staff]);
  return list;
}
