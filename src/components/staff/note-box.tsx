"use client";

import { track } from "@/components/app/usage";
import { useEffect, useState } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { Select } from "@/components/book/controls";
import { Icon } from "@/components/book/icon";
import { useClassReader } from "@/components/screens/class-reading";

export type Note = {
  bookPage: number;
  rating: number | null;
  body: string;
  updatedAt: string;
};

const notesUrl = (classroomId: string, studentId: string) =>
  `/api/v1/classrooms/${classroomId}/students/${studentId}/notes`;

/** All of a student's notes, or null when they cannot be read (signed out, not set up yet). */
async function loadNotes(classroomId: string, studentId: string): Promise<Note[] | null> {
  const r = await fetch(notesUrl(classroomId, studentId), {
    cache: "no-store",
  }).catch(() => null);
  return r?.ok ? ((await r.json()) as Note[]) : null;
}

/**
 * A teacher's note on one student's page: a rating out of five (tap the same star again to clear it) and
 * free text, saved with a button. An empty note is removed.
 */
export function NoteBox({
  classroomId,
  studentId,
  bookPage,
  note,
  onSaved,
}: {
  classroomId: string;
  studentId: string;
  bookPage: number;
  /** The saved note; undefined loads it. */
  note?: Note | null;
  onSaved?: (n: Note | null) => void;
}) {
  const t = useT();
  const { locale } = useApp();
  const [saved, setSaved] = useState<Note | null | undefined>(note);
  const [rating, setRating] = useState<number | null>(note?.rating ?? null);
  const [body, setBody] = useState(note?.body ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed" | "off">("idle");
  useEffect(() => {
    if (note !== undefined) return;
    let live = true;
    loadNotes(classroomId, studentId).then((all) => {
      if (!live) return;
      if (!all) return setState("off");
      const n = all.find((x) => x.bookPage === bookPage) ?? null;
      setSaved(n);
      setRating(n?.rating ?? null);
      setBody(n?.body ?? "");
    });
    return () => {
      live = false;
    };
  }, [classroomId, studentId, bookPage, note]);
  const changed = rating !== (saved?.rating ?? null) || body !== (saved?.body ?? "");
  const save = async () => {
    track("notes");
    setState("saving");
    const r = await fetch(notesUrl(classroomId, studentId), {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ bookPage, rating, body }),
    }).catch(() => null);
    if (!r?.ok) return setState("failed");
    const n = ((await r.json()) as { note: Note | null }).note;
    setSaved(n);
    setState("saved");
    onSaved?.(n);
  };
  const date = new Intl.DateTimeFormat(`${locale.code}-u-nu-${locale.numberingSystem}`, {
    day: "numeric",
    month: "long",
  });
  if (state === "off") return <p className="nb-muted nb-small nb-m0">{t("notes.unavailable")}</p>;
  return (
    <div className="nb-note-box">
      <div className="nb-note-stars" role="radiogroup" aria-label={t("notes.rating")}>
        {[1, 2, 3, 4, 5].map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={rating === k}
            aria-label={t("notes.stars", { n: k })}
            className="nb-note-star nb-tr-press"
            onClick={() => setRating(rating === k ? null : k)}
          >
            <Icon name="star" size={28} tone={rating !== null && k <= rating ? undefined : "gray"} />
          </button>
        ))}
      </div>
      <label className="nb-field">
        <span className="nb-label">{t("notes.text")}</span>
        <textarea
          className="nb-input"
          rows={3}
          maxLength={2000}
          value={body}
          placeholder={t("notes.placeholder")}
          onChange={(e) => {
            setBody(e.target.value);
            setState("idle");
          }}
        />
      </label>
      <div className="nb-spread">
        <span className="nb-muted nb-small" role="status">
          {state === "saving"
            ? t("grade.saving")
            : state === "failed"
              ? t("notes.failed")
              : saved && !changed
                ? t("notes.savedOn", {
                    date: date.format(new Date(saved.updatedAt)),
                  })
                : ""}
        </span>
        <button type="button" className="nb-btn nb-btn-ok" disabled={!changed || state === "saving"} onClick={save}>
          {t("notes.save")}
        </button>
      </div>
    </div>
  );
}

/** A student's record of notes, page by page, each editable, and a way to add one for another page. */
export function NotesRecord({ classroomId, studentId }: { classroomId: string; studentId: string }) {
  const t = useT();
  const { lessons } = useApp();
  const [notes, setNotes] = useState<Note[] | null | undefined>(undefined);
  const [adding, setAdding] = useState<string>("");
  useEffect(() => {
    let live = true;
    loadNotes(classroomId, studentId).then((n) => live && setNotes(n));
    return () => {
      live = false;
    };
  }, [classroomId, studentId]);
  if (notes === undefined) return <p className="nb-muted nb-m0">{t("games.loading")}</p>;
  if (notes === null) return <p className="nb-muted nb-m0">{t("notes.unavailable")}</p>;
  const pages = [...notes.map((n) => n.bookPage), ...(adding ? [Number(adding)] : [])].filter(
    (p, i, all) => all.indexOf(p) === i,
  );
  const free = lessons.filter((l) => !pages.includes(l.bookPage));
  const keep = (page: number) => (n: Note | null) => {
    setNotes((all) => [...(all ?? []).filter((x) => x.bookPage !== page), ...(n ? [n] : [])]);
    if (String(page) === adding) setAdding("");
  };
  return (
    <div className="nb-stack">
      {!pages.length && <p className="nb-muted nb-m0">{t("notes.none")}</p>}
      {pages
        .sort((a, b) => a - b)
        .map((page) => (
          <div key={page} className="nb-note-entry">
            <b>{t("notes.page", { page })}</b>
            <NoteBox
              classroomId={classroomId}
              studentId={studentId}
              bookPage={page}
              note={notes.find((n) => n.bookPage === page) ?? null}
              onSaved={keep(page)}
            />
          </div>
        ))}
      {free.length > 0 && (
        <Select
          label={t("notes.add")}
          value={adding}
          options={[
            { value: "", label: t("notes.pickPage") },
            ...free.map((l) => ({
              value: String(l.bookPage),
              label: t("games.sourcePage", {
                page: l.bookPage,
                title: l.title,
              }),
            })),
          ]}
          onChange={setAdding}
        />
      )}
    </div>
  );
}

/**
 * At the end of a book page, for a teacher reading with a student (picked in the reader chip): the note on this page
 * for that student. Renders nothing with no student picked, and for learners and guests.
 */
export function PageNote({ bookPage }: { bookPage: number }) {
  const t = useT();
  const reader = useClassReader();
  if (!reader) return null;
  const { classroomId, studentId } = reader.room;
  return (
    <section
      className="nb-card nb-anim-rise nb-overflow-visible nb-no-print nb-page-note"
      aria-label={t("notes.title")}
    >
      <h2 className="nb-h2">{t("notes.titleFor", { name: reader.name })}</h2>
      <p className="nb-muted nb-small nb-m0">{t("notes.intro", { page: bookPage })}</p>
      <NoteBox
        key={`${classroomId}:${studentId}:${bookPage}`}
        classroomId={classroomId}
        studentId={studentId}
        bookPage={bookPage}
      />
    </section>
  );
}
