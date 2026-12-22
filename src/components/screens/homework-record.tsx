"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { AudioPlayer } from "@/components/app/audio-player";
import { enqueue, flush, onQueue, pendingOf, queueBusy, queueError, type Pending } from "@/components/app/audio-queue";
import { copyText } from "@/components/app/clipboard";
import { useApp, useNumbering, useT } from "@/components/app/app-data";
import { CardListen, toggleCardSound } from "@/components/app/card-sound";
import { GradeTag, ReadGrade, useShortcuts } from "@/components/app/keys";
import { useRecorder, type RecorderError, type Take } from "@/components/app/recorder";
import { Icon } from "@/components/book/icon";
import { NurPageView } from "@/components/book/nur";
import { PageNumber } from "@/components/book/page-number";
import { Tag } from "@/components/book/parts";
import { BigWord, pillVars, wordName } from "@/components/book/word";
import type { Lesson } from "@/modules/content/service";
import type { AudioState, RecordingView } from "@/modules/homework/audio";
import { CARD_MAX_MS, HOMEWORK_AUDIO_DAYS, PAGE_MAX_MS } from "@/modules/homework/shared";
import { clock } from "@/modules/teach/timer";

import { paletteOf, SectionView } from "./page-view";

type Item = Lesson["sections"][number]["items"][number];
type Card = { it: Item; kind: string; palette: string };

const listenUrl = (token: string, id: string) => `/api/v1/homework/${token}/audio/${id}/listen`;

/** The waiting recordings of this homework, kept fresh as they are sent; `onChange` hears of every change. */
function usePending(token: string, onChange: () => void) {
  const [pending, setPending] = useState<Pending[]>([]);
  const heard = useRef(onChange);
  useEffect(() => {
    heard.current = onChange;
  });
  useEffect(() => {
    let live = true;
    const read = () => void pendingOf(token).then((p) => live && setPending(p));
    read();
    const off = onQueue(() => {
      read();
      heard.current();
    });
    void flush(token);
    return () => {
      live = false;
      off();
    };
  }, [token]);
  return { pending, busy: queueBusy(), error: queueError() };
}

/** A waiting recording's address to hear it, made once for each recording (`id`) and kept for the visit. */
const blobUrls = new Map<string, string>();
const blobUrl = (p: Pending) => {
  const id = `${p.key}|${p.at}`;
  let u = blobUrls.get(id);
  if (!u) {
    u = URL.createObjectURL(p.blob);
    blobUrls.set(id, u);
  }
  return u;
};
const takeOf = (p: Pending | null | undefined): Take | null =>
  p ? { blob: p.blob, mime: p.mime, durationMs: p.durationMs, url: blobUrl(p) } : null;

/** Waits until the waiting recordings have all been sent, or a send has failed. */
async function settle(token: string) {
  for (let n = 0; n < 600 && queueBusy(); n++) await new Promise((r) => setTimeout(r, 200));
  await flush(token);
  for (let n = 0; n < 600 && queueBusy(); n++) await new Promise((r) => setTimeout(r, 200));
  return (await pendingOf(token)).length === 0;
}

const online = (l: () => void) => {
  window.addEventListener("online", l);
  window.addEventListener("offline", l);
  return () => {
    window.removeEventListener("online", l);
    window.removeEventListener("offline", l);
  };
};
const useOnline = () =>
  useSyncExternalStore(
    online,
    () => navigator.onLine,
    () => true,
  );

/**
 * A homework recorded aloud, opened from its link with no account. The whole page in one recording (up to five
 * minutes), or each card in turn (up to thirty seconds), with the parent marking each card once it is recorded.
 * Each recording is kept on the device and sent in the background, so a closed browser or a dropped connection
 * loses nothing; the link picks up where it was left. Once sent, the learner can listen while the teacher reviews;
 * the teacher's result shows here, and a request to read again opens only the cards the teacher chose. When the
 * teacher allowed it, a recorded card has a Listen button with the model's voice (`cardAudio`), which is silent and
 * disabled while the learner records, so it is never in a recording.
 */
export function HomeworkRecord({
  lesson,
  homework,
  initial,
  cardAudio = {},
}: {
  lesson: Lesson;
  homework: { token: string; student: string };
  initial: AudioState;
  /** The recorded cards of the page: the item's id to the address of its sound. */
  cardAudio?: Record<string, string>;
}) {
  const t = useT();
  const { catalog, locale } = useApp();
  const { token } = homework;
  const [state, setState] = useState(initial);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    const r = await fetch(`/api/v1/homework/${token}/audio`, { cache: "no-store" }).catch(() => null);
    if (r?.ok) setState((await r.json()) as AudioState);
  }, [token]);
  // A sent recording becomes part of the server's state.
  const queue = usePending(token, () => void reload());

  const cards: Card[] = useMemo(
    () =>
      lesson.sections.flatMap((s) =>
        s.kind === "rule_definition"
          ? []
          : s.items.flatMap((it, idx) =>
              it.isDrillable ? [{ it, kind: s.kind, palette: paletteOf(s, it, idx, catalog.palette) }] : [],
            ),
      ),
    [lesson, catalog.palette],
  );

  const redo = state.review === "redo" && !state.submittedAt;
  const since = redo && state.reviewedAt ? state.reviewedAt : null;
  // The cards the teacher asked to hear again; none named means all of them.
  const redoIds = useMemo(() => {
    const ids = new Set([...state.latest, ...state.earlier].filter((r) => r.redo && r.itemId).map((r) => r.itemId!));
    return ids;
  }, [state]);
  const open = redo && redoIds.size ? cards.filter((c) => redoIds.has(c.it.id)) : cards;

  const fresh = (r: RecordingView | undefined) => Boolean(r && (!since || r.createdAt > since));
  const latestOf = (itemId: string | null) => state.latest.find((r) => r.itemId === itemId);
  const pendingFor = (itemId: string | null) => queue.pending.find((p) => p.itemId === itemId);
  const doneCard = (id: string) => {
    if (pendingFor(id)?.mark) return true;
    const r = latestOf(id);
    return fresh(r) && Boolean(r?.parentMark);
  };

  const submit = async () => {
    setSending(true);
    setSendError(null);
    const all = await settle(token);
    if (!all) {
      setSending(false);
      setSendError(queueError() === "offline" ? "record.offline" : "record.sendFailed");
      return;
    }
    const r = await fetch(`/api/v1/homework/${token}/submit`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ locale: locale.code }),
    }).catch(() => null);
    setSending(false);
    if (!r?.ok) {
      setSendError(r?.status === 410 ? "record.ended" : r ? "record.notReady" : "record.offline");
      return;
    }
    await reload();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const head = (
    <div className="nb-homework-head">
      <p className="nb-m0">
        <b>{t("homework.for", { name: homework.student })}</b>
        <br />
        {state.mode === "page" ? t("record.howToPage") : t("record.howToCards")}
      </p>
    </div>
  );

  if (state.submittedAt || state.review === "accepted")
    return (
      <main className="nb-page nb-hw-audio">
        <Sent state={state} token={token} cards={cards} student={homework.student} page={lesson.bookPage} />
      </main>
    );

  return (
    <main className="nb-page nb-hw-audio">
      {head}
      {redo && (
        <div className="nb-band nb-hw-redo" style={pillVars("peach")} role="status">
          <b>{t("record.redoTitle")}</b>
          {state.teacherNote && <p className="nb-m0">{state.teacherNote}</p>}
          {state.mode === "cards" && <p className="nb-m0">{t("record.redoCards", { n: t.num(open.length) })}</p>}
        </div>
      )}
      <p className="nb-muted nb-m0 nb-hw-privacy">
        <Icon name="lock" size={18} /> {t("record.privacy", { n: t.num(HOMEWORK_AUDIO_DAYS) })}
      </p>
      {state.mode === "page" ? (
        <PageMode
          lesson={lesson}
          token={token}
          saved={fresh(latestOf(null)) ? latestOf(null)! : null}
          pending={pendingFor(null) ?? null}
          sending={sending}
          onSend={submit}
        />
      ) : (
        <CardsMode
          token={token}
          cards={open}
          cardAudio={cardAudio}
          done={doneCard}
          saved={(id) => (fresh(latestOf(id)) ? latestOf(id)! : null)}
          pending={pendingFor}
          sending={sending}
          onSend={submit}
        />
      )}
      <QueueLine busy={queue.busy} error={queue.error} waiting={queue.pending.length} />
      {sendError && (
        <p className="nb-error" role="alert">
          {t(sendError)}
        </p>
      )}
    </main>
  );
}

/** How the background sending is going. */
function QueueLine({ busy, error, waiting }: { busy: boolean; error: string | null; waiting: number }) {
  const t = useT();
  const isOnline = useOnline();
  if (!waiting && error !== "size" && error !== "closed") return null;
  const msg =
    error === "size"
      ? "record.tooBig"
      : error === "closed"
        ? "record.closed"
        : !isOnline || error === "offline"
          ? "record.waitingNet"
          : busy
            ? "record.uploading"
            : "record.waiting";
  return (
    <p className={error === "size" || error === "closed" ? "nb-error" : "nb-muted"} role="status" aria-live="polite">
      {t(msg, { n: t.num(waiting) })}
    </p>
  );
}

/** Why the microphone cannot be used, and what to do. */
function RecorderTrouble({ error }: { error: RecorderError }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <div className="nb-error nb-rec-trouble" role="alert">
      <p className="nb-m0">{t(`record.err.${error}`)}</p>
      {error === "inapp" && (
        <button
          type="button"
          className="nb-btn nb-btn-soft nb-w-auto"
          onClick={() => void copyText(window.location.href).then(() => setCopied(true))}
        >
          <Icon name="share" size={20} /> {copied ? t("record.copied") : t("record.copyLink")}
        </button>
      )}
    </div>
  );
}

/**
 * Record and stop, with the clock and the time allowed; then hear the take and record again. `children` sits beside
 * the take (the page's Send button).
 */
function RecorderBar({
  maxMs,
  take,
  rec,
  saved,
  token,
  children,
}: {
  maxMs: number;
  take: Take | null;
  rec: ReturnType<typeof useRecorder>;
  /** A recording the server already has, heard when there is no new take. */
  saved: { id: string; durationMs: number | null } | null;
  token: string;
  children?: React.ReactNode;
}) {
  const t = useT();
  const recording = rec.state === "recording";
  return (
    <div className="nb-recbar" data-recording={recording ? "" : undefined}>
      {rec.error && <RecorderTrouble error={rec.error} />}
      <div className="nb-recbar-row">
        {recording ? (
          <button type="button" className="nb-btn nb-btn-again nb-w-auto nb-rec-btn" onClick={rec.stop}>
            <Icon name="stop" size={24} /> {t("record.stop")}
          </button>
        ) : (
          <button
            type="button"
            className="nb-btn nb-btn-soft nb-w-auto nb-rec-btn"
            disabled={rec.state === "asking"}
            onClick={() => void rec.start()}
          >
            <Icon name="mic" size={24} /> {take || saved ? t("record.again") : t("record.start")}
          </button>
        )}
        {(recording || rec.state === "asking") && (
          <span className="nb-rec-clock" role="timer" dir="ltr" aria-label={t("record.recording")}>
            <span className="nb-rec-dot" aria-hidden="true" />
            {clock(rec.elapsed / 1000, t.num)} / {clock(maxMs / 1000, t.num)}
          </span>
        )}
        {!recording && take && <AudioPlayer src={take.url} durationMs={take.durationMs} label={t("record.yours")} compact />}
        {!recording && !take && saved && (
          <AudioPlayer
            src={listenUrl(token, saved.id)}
            durationMs={saved.durationMs}
            label={t("record.yours")}
            compact
          />
        )}
        {!recording && children}
      </div>
      {!recording && !take && !saved && !rec.error && (
        <p className="nb-muted nb-m0">{t("record.limit", { time: clock(maxMs / 1000, t.num) })}</p>
      )}
    </div>
  );
}

function PageMode({
  lesson,
  token,
  saved,
  pending,
  sending,
  onSend,
}: {
  lesson: Lesson;
  token: string;
  saved: RecordingView | null;
  pending: Pending | null;
  sending: boolean;
  onSend: () => void;
}) {
  const t = useT();
  const { catalog } = useApp();
  const rec = useRecorder(PAGE_MAX_MS);
  const take = rec.take;
  // A take still waiting on the device (from an earlier visit, or not yet sent) is heard like a new one.
  const shown = take ?? takeOf(pending);

  const send = async () => {
    if (take) await enqueue({ token, itemId: null, blob: take.blob, mime: take.mime, durationMs: take.durationMs });
    onSend();
  };

  return (
    <>
      <section className="nb-card" aria-label={t("lesson.pageTag", { page: lesson.bookPage })}>
        <div className="nb-spread">
          <PageNumber page={lesson.bookPage} />
        </div>
        <div className="nb-book" dir="rtl" lang="ar">
          {lesson.nurPage ? (
            <>
              <h1 className="nb-sr-only">{lesson.title}</h1>
              <NurPageView page={lesson.nurPage}>
                {lesson.sections.map((x) => (
                  <SectionView key={x.id} section={x} palette={catalog.palette} />
                ))}
              </NurPageView>
            </>
          ) : (
            <>
              <h1 className="nb-h1">{lesson.title}</h1>
              {lesson.sections.map((x) => (
                <SectionView key={x.id} section={x} palette={catalog.palette} />
              ))}
            </>
          )}
        </div>
      </section>
      <div className="nb-recbar-dock">
        <RecorderBar maxMs={PAGE_MAX_MS} take={shown} rec={rec} saved={saved} token={token}>
          <button
            type="button"
            className="nb-btn nb-btn-ok nb-w-auto"
            disabled={sending || !(shown || saved)}
            onClick={() => void send()}
          >
            <Icon name="check" size={22} colours={{ fill: "color.surface", line: "color.surface" }} />
            {sending ? t("record.sending") : t("record.send")}
          </button>
        </RecorderBar>
      </div>
    </>
  );
}

function CardsMode({
  token,
  cards,
  cardAudio,
  done,
  saved,
  pending,
  sending,
  onSend,
}: {
  token: string;
  cards: Card[];
  cardAudio: Record<string, string>;
  done: (id: string) => boolean;
  saved: (id: string) => RecordingView | null;
  pending: (id: string) => Pending | undefined;
  sending: boolean;
  onSend: () => void;
}) {
  const t = useT();
  const first = cards.findIndex((c) => !done(c.it.id));
  const [i, setI] = useState(first < 0 ? cards.length : first);
  const left = cards.filter((c) => !done(c.it.id)).length;

  const next = (from: number) => {
    const after = cards.findIndex((c, k) => k > from && !done(c.it.id) && k !== from);
    const before = cards.findIndex((c, k) => k < from && !done(c.it.id));
    setI(after >= 0 ? after : before >= 0 ? before : cards.length);
  };

  if (i >= cards.length || !cards[i])
    return (
      <section className="nb-card nb-hw-ready nb-center" aria-label={t("record.allDone")}>
        <Icon name="crown" size={40} />
        <b>{left ? t("record.someLeft", { n: t.num(left) }) : t("record.allDone")}</b>
        <div className="nb-hw-ready-btns">
          <button type="button" className="nb-btn nb-btn-soft nb-w-auto" onClick={() => setI(0)}>
            <Icon name="cards" size={22} /> {t("record.reviewCards")}
          </button>
          <button
            type="button"
            className="nb-btn nb-btn-ok nb-w-auto"
            disabled={sending || left > 0}
            onClick={onSend}
          >
            <Icon name="check" size={22} colours={{ fill: "color.surface", line: "color.surface" }} />
            {sending ? t("record.sending") : t("record.send")}
          </button>
        </div>
      </section>
    );

  const card = cards[i];
  return (
    <CardStep
      key={card.it.id}
      token={token}
      card={card}
      soundUrl={cardAudio[card.it.id]}
      n={i}
      total={cards.length}
      left={left}
      done={done(card.it.id)}
      saved={saved(card.it.id)}
      pending={pending(card.it.id)}
      onPrev={i > 0 ? () => setI(i - 1) : null}
      onNext={() => (i + 1 < cards.length ? setI(i + 1) : setI(cards.length))}
      onMarked={() => next(i)}
    />
  );
}

/** One card: its word, its own recording (thirty seconds), and the parent's mark once it is recorded. */
function CardStep({
  token,
  card,
  soundUrl,
  n,
  total,
  left,
  done,
  saved,
  pending,
  onPrev,
  onNext,
  onMarked,
}: {
  token: string;
  card: Card;
  /** The address of this card's recorded sound, when it has one and the teacher allowed it. */
  soundUrl: string | undefined;
  n: number;
  total: number;
  left: number;
  done: boolean;
  saved: RecordingView | null;
  pending: Pending | undefined;
  onPrev: (() => void) | null;
  onNext: () => void;
  onMarked: () => void;
}) {
  const t = useT();
  const rec = useRecorder(CARD_MAX_MS);
  const take = rec.take;
  const mark = pending?.mark ?? saved?.parentMark ?? null;
  // The model's voice is never played while the learner records, so it cannot end up in the recording.
  const recording = rec.state !== "idle";
  useShortcuts(soundUrl && !recording ? { "cards.listen": () => toggleCardSound(soundUrl) } : {});

  const grade = (g: "correct" | "wrong") => {
    if (take) void enqueue({ token, itemId: card.it.id, blob: take.blob, mime: take.mime, durationMs: take.durationMs, mark: g });
    else if (pending) void enqueue({ ...pending, mark: g });
    else if (saved)
      void fetch(`/api/v1/homework/${token}/audio/${saved.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mark: g }),
      }).catch(() => null);
    onMarked();
  };

  const shown = take ?? takeOf(pending);

  return (
    <section className="nb-cards nb-hw-cards" aria-label={t("lesson.cards")}>
      <div className="nb-bigcard-row">
        <button
          type="button"
          className="nb-bigcard-arrow nb-bigcard-prev nb-tr-press"
          aria-label={t("lesson.prevCard")}
          title={t("lesson.prevCard")}
          disabled={!onPrev}
          onClick={() => onPrev?.()}
        >
          <Icon name="back" size={30} tone="lavender" />
        </button>
        <div
          className="nb-bigcard nb-anim-turn"
          style={{
            ...pillVars(card.palette),
            fontFamily: card.it.script === "uthmani" ? "var(--nb-font-quran)" : undefined,
          }}
        >
          <span className="nb-bigcard-corner nb-bigcard-count">
            {t("cards.progress", { n: n + 1, total })}
          </span>
          <span className="nb-bigcard-corner nb-bigcard-kind">
            {done && mark ? (
              <GradeTag mark={mark} />
            ) : (
              <Tag palette="sky">{t("record.cardsLeft", { n: t.num(left) })}</Tag>
            )}
          </span>
          <BigWord segments={card.it.segments} card={card.it.card} kind={card.kind} />
          {soundUrl && <CardListen url={soundUrl} disabled={recording} />}
        </div>
        <button
          type="button"
          className="nb-bigcard-arrow nb-bigcard-next nb-tr-press"
          aria-label={t("lesson.nextCard")}
          title={t("lesson.nextCard")}
          onClick={onNext}
        >
          <Icon name="forward" size={30} tone="lavender" />
        </button>
      </div>
      <RecorderBar maxMs={CARD_MAX_MS} take={shown} rec={rec} saved={saved} token={token} />
      {!shown && !saved && rec.state !== "recording" && (
        <p className="nb-muted nb-m0 nb-center">{t("record.markAfter")}</p>
      )}
      <ReadGrade onGrade={grade} disabled={rec.state !== "idle" || !(shown || saved)} />
    </section>
  );
}

/** After sending: waiting for the teacher, or the teacher's result; the recordings can be heard meanwhile. */
function Sent({
  state,
  token,
  cards,
  student,
  page,
}: {
  state: AudioState;
  token: string;
  cards: Card[];
  student: string;
  page: number;
}) {
  const t = useT();
  const { locale } = useApp();
  const nu = useNumbering();
  const day = new Intl.DateTimeFormat(`${locale.code}-u-nu-${nu}`, { dateStyle: "medium" });
  const accepted = state.review === "accepted";
  const byItem = new Map(state.latest.map((r) => [r.itemId ?? "", r]));
  return (
    <>
      <div className="nb-band nb-center nb-hw-sent" role="status" style={pillVars(accepted ? "lime" : "sky")}>
        <Icon name={accepted ? "crown" : "check"} size={40} />
        <b>{t("homework.for", { name: student })}</b>
        <span>{t("homework.title", { page })}</span>
        <b>{accepted ? t("record.accepted") : t("record.waitingTeacher")}</b>
        {accepted && state.teacherNote && <p className="nb-m0 nb-hw-note">{state.teacherNote}</p>}
      </div>
      <section className="nb-card nb-hw-list" aria-label={t("record.yours")}>
        <h2 className="nb-h3 nb-m0">{t("record.yours")}</h2>
        {state.mode === "page" ? (
          byItem.get("") && <Listen token={token} r={byItem.get("")!} label={t("record.yours")} full />
        ) : (
          <ul className="nb-hw-rows">
            {cards.map((c) => {
              const r = byItem.get(c.it.id);
              const name = wordName(c.it.segments, c.kind);
              return (
                <li key={c.it.id} className="nb-hw-row">
                  <span className="nb-hw-word" dir="rtl" lang="ar">
                    {name}
                  </span>
                  {r?.parentMark && (
                    <GradeTag mark={r.parentMark} />
                  )}
                  {r && <Listen token={token} r={r} label={name} />}
                </li>
              );
            })}
          </ul>
        )}
        <p className="nb-muted nb-m0">{t("record.kept", { date: day.format(new Date(state.endsAt)) })}</p>
      </section>
    </>
  );
}

function Listen({ token, r, label, full = false }: { token: string; r: RecordingView; label: string; full?: boolean }) {
  const t = useT();
  if (r.gone) return <span className="nb-muted">{t("record.gone")}</span>;
  return <AudioPlayer src={listenUrl(token, r.id)} durationMs={r.durationMs} label={label} compact={!full} />;
}
