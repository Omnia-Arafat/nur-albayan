"use client";

import { markStart } from "@/components/app/tour";
import { copyText } from "@/components/app/clipboard";
import { useEffect, useId, useState } from "react";

import { useApp, useT } from "@/components/app/app-data";
import { useClassReader } from "@/components/screens/class-reading";
import { opening } from "@/components/app/opening";
import { Icon } from "@/components/book/icon";
import { Select, Switch } from "@/components/book/controls";
import {
  AUDIO_MODES,
  cardSoundFits,
  HOMEWORK_GAMES,
  homeworkPath,
  localDay,
  type AudioMode,
  type HomeworkGame,
  type HomeworkRow,
} from "@/modules/homework/shared";

/** A week from today, the due day a teacher most often picks. */
const inAWeek = () => localDay(new Date(Date.now() + 7 * 86_400_000));

/**
 * "Assign as homework", on a page's menu for teachers: the learner's name and a due day give one link to this one
 * page (the only place a homework is made; the dashboard lists them). The link is said in a status line with a button
 * to copy it. The name starts as the student picked in the reader chip, if any. The student hears the page's recorded
 * cards only if the teacher turns it on here, and only where it can be: the plain challenge or recording card by card,
 * on a page with at least one recorded card (`hasCardSound`).
 */
export function HomeworkAssign({ bookPage, hasCardSound }: { bookPage: number; hasCardSound: boolean }) {
  const t = useT();
  const { locale, catalog } = useApp();
  const id = useId();
  const [staff, setStaff] = useState(false);
  const [open, setOpen] = useState(false);
  const reader = useClassReader();
  // Until the teacher types, the name is the student picked in the reader chip (known a moment after the page opens).
  const [typed, setName] = useState<string | null>(null);
  const name = typed ?? reader?.name ?? "";
  const [due, setDue] = useState(inAWeek);
  const [game, setGame] = useState<HomeworkGame>("challenge");
  const [audioMode, setAudioMode] = useState<AudioMode>("none");
  const [cardSound, setCardSound] = useState(false);
  // Recording is offered only where the site can keep the recordings.
  const [canRecord, setCanRecord] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [made, setMade] = useState<{ name: string; url: string; page: number } | null>(null);
  const [copied, setCopied] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    void opening<{ viewer?: { staff?: boolean } | null }>("me", "/api/v1/me").then((m) => {
      if (!live || !m?.viewer?.staff) return;
      setStaff(true);
      void fetch("/api/v1/homework")
        .then((r) => (r.ok ? (r.json() as Promise<{ audio?: boolean }>) : null))
        .then((x) => live && setCanRecord(Boolean(x?.audio)))
        .catch(() => null);
    });
    return () => {
      live = false;
    };
  }, []);
  if (!staff) return null;
  const soundOffered = hasCardSound && cardSoundFits(audioMode === "none" ? game : "challenge", audioMode);
  const gameName = (g: HomeworkGame) =>
    g === "challenge" ? t("homework.gameChallenge") : (catalog.games.find((x) => x.key === g)?.name ?? g);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError(t("homework.needName"));
    const page = bookPage;
    setBusy(true);
    setError("");
    setCopied(null);
    const res = await fetch("/api/v1/homework", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        studentName: name.trim(),
        bookPage: page,
        dueOn: due,
        // A recorded homework reads the page or its cards aloud; a word game waits for a later version.
        game: audioMode === "none" ? game : "challenge",
        audioMode,
        cardSound: soundOffered && cardSound,
      }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError(t("homework.failed"));
    const h = (await res.json()) as HomeworkRow;
    markStart("homework");
    setMade({ name: h.studentName, url: window.location.origin + homeworkPath(locale.code, h.token), page });
    setName("");
    setCardSound(false);
  };

  return (
    <div className="nb-homework-assign">
      <button
        type="button"
        className="nb-btn nb-btn-soft nb-w-auto"
        aria-expanded={open}
        aria-controls={`${id}-form`}
        onClick={() => setOpen(!open)}
      >
        <Icon name="certificate" size={22} /> {t("homework.assign")}
      </button>
      <div id={`${id}-form`} hidden={!open}>
        <form className="nb-stack-sm" onSubmit={submit} noValidate>
          <label className="nb-field">
            <span className="nb-label">{t("homework.studentName")}</span>
            <input
              className="nb-input"
              value={name}
              maxLength={80}
              autoComplete="off"
              required
              aria-invalid={error === t("homework.needName") || undefined}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="nb-field">
            <span className="nb-label">{t("homework.dueOn")}</span>
            <input
              className="nb-input"
              type="date"
              value={due}
              min={localDay()}
              required
              onChange={(e) => setDue(e.target.value)}
            />
          </label>
          {canRecord && (
            <Select
              label={t("homework.kind")}
              value={audioMode}
              onChange={(v) => setAudioMode(v as AudioMode)}
              options={AUDIO_MODES.map((m) => ({ value: m, label: t(`homework.kind.${m}`) }))}
            />
          )}
          {audioMode === "none" ? (
            <Select
              label={t("homework.game")}
              value={game}
              onChange={(v) => setGame(v as HomeworkGame)}
              options={HOMEWORK_GAMES.map((g) => ({ value: g, label: gameName(g) }))}
            />
          ) : (
            <p className="nb-muted nb-m0">{t(`homework.kindHint.${audioMode}`)}</p>
          )}
          {soundOffered && <Switch label={t("homework.cardSound")} checked={cardSound} onChange={setCardSound} />}
          {error && (
            <p className="nb-error nb-m0" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="nb-btn nb-btn-ok nb-w-auto" disabled={busy}>
            {t("homework.create")}
          </button>
        </form>
        <div role="status" className="nb-homework-made">
          {made && (
            <>
              <p className="nb-m0">{t("homework.made", { name: made.name, page: t.num(made.page) })}</p>
              <label className="nb-field">
                <span className="nb-label">{t("homework.link")}</span>
                <input className="nb-input" dir="ltr" readOnly value={made.url} onFocus={(e) => e.target.select()} />
              </label>
              <button
                type="button"
                className="nb-btn nb-btn-soft nb-w-auto"
                onClick={async () => setCopied(await copyText(made.url))}
              >
                {t("homework.copy")}
              </button>
              {copied !== null && <p className="nb-m0">{t(copied ? "homework.copied" : "homework.copyFailed")}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
