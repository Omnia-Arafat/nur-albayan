"use client";

import { useEffect, useMemo, useState } from "react";

import { AudioPlayer } from "@/components/app/audio-player";
import { useApp, useT } from "@/components/app/app-data";
import { copyText } from "@/components/app/clipboard";
import { GradeTag } from "@/components/app/keys";
import { Seg, Switch } from "@/components/book/controls";
import { Dialog } from "@/components/book/dialog";
import { wordName } from "@/components/book/word";
import type { Lesson } from "@/modules/content/service";
import type { AudioState, RecordingView } from "@/modules/homework/audio";
import { homeworkPath, type HomeworkRow } from "@/modules/homework/shared";

const NOTE_MAX = 500;

/**
 * The teacher hears a recorded homework and marks it: the page's recording, or each card's with the parent's mark
 * and a switch for "read again"; then accepted or read again, and a short note the learner's link shows. A summary
 * for WhatsApp (the learner, the page, the result, the words to read again, the note) is copied in one tap.
 */
export function HomeworkReview({
  row,
  onClose,
  onSaved,
}: {
  row: HomeworkRow;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useT();
  const { locale } = useApp();
  const [state, setState] = useState<AudioState | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [failed, setFailed] = useState(false);
  const [review, setReview] = useState<"accepted" | "redo">("accepted");
  const [note, setNote] = useState("");
  const [redo, setRedo] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");

  useEffect(() => {
    let live = true;
    void Promise.all([
      fetch(`/api/v1/homework/${row.token}/review`, { cache: "no-store" }).then((r) =>
        r.ok ? (r.json() as Promise<AudioState>) : null,
      ),
      row.audioMode === "cards"
        ? fetch(`/api/v1/lessons/${row.bookPage}?locale=${locale.code}`).then((r) =>
            r.ok ? (r.json() as Promise<Lesson>) : null,
          )
        : Promise.resolve(null),
    ])
      .then(([s, l]) => {
        if (!live) return;
        if (!s) return setFailed(true);
        setState(s);
        setLesson(l);
        // A parent's "try again" suggests asking for it again; the teacher decides.
        const wrong = s.latest.some((r) => r.parentMark === "wrong");
        setReview(s.review ?? (wrong ? "redo" : "accepted"));
        setNote(s.teacherNote ?? "");
        // The parent's "try again" marks are the first guess at what to read again.
        const marked = s.latest.filter((r) => r.itemId && (r.redo || r.parentMark === "wrong")).map((r) => r.itemId!);
        setRedo(new Set(marked));
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [row.token, row.audioMode, row.bookPage, locale.code]);

  const cards = useMemo(
    () =>
      lesson
        ? lesson.sections.flatMap((s) =>
            s.kind === "rule_definition"
              ? []
              : s.items.filter((it) => it.isDrillable).map((it) => ({ id: it.id, name: wordName(it.segments, s.kind) })),
          )
        : [],
    [lesson],
  );
  const byItem = new Map((state?.latest ?? []).map((r) => [r.itemId ?? "", r]));
  const redoWords = cards.filter((c) => redo.has(c.id)).map((c) => c.name);

  const summary = () => {
    const lines = [
      t("review.summaryHead", { name: row.studentName, page: t.num(row.bookPage) }),
      t("review.summaryResult", { result: t(review === "accepted" ? "review.accepted" : "review.redo") }),
    ];
    if (review === "redo" && redoWords.length) lines.push(t("review.summaryWords", { words: redoWords.join(t("review.wordSep")) }));
    if (note.trim()) lines.push(t("review.summaryNote", { note: note.trim() }));
    if (review === "redo")
      lines.push(t("review.summaryLink", { url: window.location.origin + homeworkPath(locale.code, row.token) }));
    // WhatsApp lays out each line by itself: the direction marks kept around a name or link would only break the link.
    return lines.join("\n").replace(/[\u2068\u2069]/g, "");
  };

  const save = async () => {
    setBusy(true);
    setSaid("");
    const r = await fetch(`/api/v1/homework/${row.token}/review`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ review, note: note.trim(), redoItems: review === "redo" ? [...redo] : [] }),
    }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setSaid(t("review.failed"));
    setState((await r.json()) as AudioState);
    setSaid(t("review.saved"));
    onSaved();
  };

  const copy = async () => setSaid(t((await copyText(summary())) ? "review.copied" : "homework.copyFailed"));

  const listen = (r: RecordingView | undefined, label: string, full = false) =>
    !r ? (
      <span className="nb-muted">{t("review.notRecorded")}</span>
    ) : r.gone ? (
      <span className="nb-muted">{t("record.gone")}</span>
    ) : (
      <AudioPlayer
        src={`/api/v1/homework/${row.token}/audio/${r.id}/listen`}
        durationMs={r.durationMs}
        label={label}
        compact={!full}
      />
    );

  return (
    <Dialog
      title={t("review.dialogTitle", { name: row.studentName, page: t.num(row.bookPage) })}
      icon="mic"
      tone="salmon"
      onClose={onClose}
      list
      actions={
        state && (
          <>
            <button type="button" className="nb-btn nb-btn-ok nb-w-auto" disabled={busy} onClick={() => void save()}>
              {t("review.save")}
            </button>
            <button type="button" className="nb-btn nb-btn-soft nb-w-auto" onClick={() => void copy()}>
              {t("review.copy")}
            </button>
          </>
        )
      }
    >
      {failed ? (
        <p className="nb-error">{t("review.loadFailed")}</p>
      ) : !state ? (
        <p className="nb-muted">{t("review.loading")}</p>
      ) : (
        <div className="nb-stack nb-hw-review">
          {!state.submittedAt && !state.review && <p className="nb-muted nb-m0">{t("review.notSent")}</p>}
          {state.mode === "page" ? (
            listen(byItem.get(""), t("review.pageRecording"), true)
          ) : (
            <ul className="nb-hw-rows">
              {cards.map((c) => {
                const r = byItem.get(c.id);
                return (
                  <li key={c.id} className="nb-hw-row" data-redo={redo.has(c.id) ? "" : undefined}>
                    <span className="nb-hw-word" dir="rtl" lang="ar">
                      {c.name}
                    </span>
                    {r?.parentMark && (
                      <GradeTag mark={r.parentMark} />
                    )}
                    {listen(r, c.name)}
                    <Switch
                      label={t("review.needsRedo")}
                      checked={redo.has(c.id)}
                      onChange={(on) => {
                        const next = new Set(redo);
                        if (on) next.add(c.id);
                        else next.delete(c.id);
                        setRedo(next);
                        if (on) setReview("redo");
                      }}
                    />
                  </li>
                );
              })}
            </ul>
          )}
          <Seg
            label={t("review.result")}
            showLabel
            value={review}
            onChange={setReview}
            options={[
              { value: "accepted", label: t("review.accepted") },
              { value: "redo", label: t("review.redo") },
            ]}
          />
          {review === "redo" && state.mode === "cards" && (
            <p className="nb-muted nb-m0">
              {redo.size ? t("review.redoSome", { n: t.num(redo.size) }) : t("review.redoAll")}
            </p>
          )}
          <label className="nb-field">
            <span className="nb-label">{t("review.note")}</span>
            <textarea
              className="nb-input"
              rows={3}
              maxLength={NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <p className="nb-muted nb-m0" role="status">
            {said}
          </p>
        </div>
      )}
    </Dialog>
  );
}
