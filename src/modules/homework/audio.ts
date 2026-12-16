import "server-only";

import { and, asc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";

import { audioPath, audioSize, removeAudio } from "./audio-store";
import { AUDIO_TYPES, CARD_MAX_BYTES, HOMEWORK_AUDIO_DAYS, PAGE_MAX_BYTES, audioEndsAt } from "./shared";

type Hw = typeof s.homework.$inferSelect;
type Rec = typeof s.homeworkRecordings.$inferSelect;

/** One recording as the learner's page and the teacher's review show it. */
export type RecordingView = {
  id: string;
  itemId: string | null;
  durationMs: number | null;
  parentMark: "correct" | "wrong" | null;
  redo: boolean;
  /** The file was deleted with the homework's recordings: its marks stay, it can no longer be heard. */
  gone: boolean;
  createdAt: string;
};

/** A recorded homework's state, for the learner's link and the teacher's review. */
export type AudioState = {
  mode: "page" | "cards";
  submittedAt: string | null;
  review: "accepted" | "redo" | null;
  teacherNote: string | null;
  reviewedAt: string | null;
  endsAt: string;
  /** The latest recording of each card (or of the page), in the order they were made. */
  latest: RecordingView[];
  /** Every earlier recording, kept until the homework's recordings are deleted. */
  earlier: RecordingView[];
};

const view = (r: Rec): RecordingView => ({
  id: r.id,
  itemId: r.itemId,
  durationMs: r.durationMs,
  parentMark: r.parentMark === "correct" || r.parentMark === "wrong" ? r.parentMark : null,
  redo: r.redo,
  gone: Boolean(r.deletedAt),
  createdAt: r.createdAt.toISOString(),
});

/** The homework a link opens, with its id and making time; null for a token that is not one. */
export async function homeworkRow(db: Db, token: string): Promise<Hw | null> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  const [h] = await db.select().from(s.homework).where(eq(s.homework.token, token));
  return h ?? null;
}

/** A recorded homework's link ends HOMEWORK_AUDIO_DAYS after it was made. */
export const expired = (h: Pick<Hw, "audioMode" | "createdAt">, now = new Date()) =>
  h.audioMode !== "none" && now >= audioEndsAt(h.createdAt);

export async function audioState(db: Db, h: Hw): Promise<AudioState> {
  const rows = await db
    .select()
    .from(s.homeworkRecordings)
    .where(and(eq(s.homeworkRecordings.homeworkId, h.id), sql`${s.homeworkRecordings.confirmedAt} is not null`))
    .orderBy(asc(s.homeworkRecordings.createdAt));
  const last = new Map<string, Rec>();
  for (const r of rows) last.set(r.itemId ?? "", r);
  const latest = [...last.values()];
  return {
    mode: h.audioMode === "page" ? "page" : "cards",
    submittedAt: h.submittedAt?.toISOString() ?? null,
    review: h.review === "accepted" || h.review === "redo" ? h.review : null,
    teacherNote: h.teacherNote,
    reviewedAt: h.reviewedAt?.toISOString() ?? null,
    endsAt: audioEndsAt(h.createdAt).toISOString(),
    latest: latest.map(view),
    earlier: rows.filter((r) => !latest.includes(r)).map(view),
  };
}

/** The cards the teacher last asked to be read again (marked on the recording the teacher heard). */
export const redoItems = (state: AudioState) =>
  new Set([...state.latest, ...state.earlier].filter((r) => r.redo && r.itemId).map((r) => r.itemId as string));

/**
 * Whether the learner may record now, and what: nothing once sent (until the teacher asks again); after a "redo"
 * on cards, only the cards the teacher marked.
 */
export function openFor(h: Hw, state: AudioState, itemId: string | null) {
  if (expired(h) || h.submittedAt) return false;
  if (h.audioMode === "page") return itemId === null;
  if (itemId === null) return false;
  if (h.review !== "redo") return true;
  return redoItems(state).has(itemId);
}

export type NewRecording = { itemId: string | null; mime: string; bytes: number };

/** A new recording's row (not yet counted) and its place in the store, or the reason it is refused. */
export async function startRecording(db: Db, h: Hw, input: NewRecording) {
  const type = AUDIO_TYPES.find((t) => input.mime.split(";")[0].trim() === t);
  if (!type) return { error: "type" as const };
  if (input.bytes > (input.itemId === null ? PAGE_MAX_BYTES : CARD_MAX_BYTES)) return { error: "size" as const };
  const state = await audioState(db, h);
  if (!openFor(h, state, input.itemId)) return { error: "closed" as const };
  const id = crypto.randomUUID();
  const path = audioPath(h.id, id, type);
  await db.insert(s.homeworkRecordings).values({ id, homeworkId: h.id, itemId: input.itemId, path, mime: type });
  return { id, path };
}

async function recordingOf(db: Db, h: Hw, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [r] = await db
    .select()
    .from(s.homeworkRecordings)
    .where(and(eq(s.homeworkRecordings.id, id), eq(s.homeworkRecordings.homeworkId, h.id)));
  return r ?? null;
}

/**
 * Counts a recording once its file is in the store and within its size; a file too big is deleted. A card read
 * again after the teacher asked carries the teacher's mark until the teacher looks again.
 */
export async function confirmRecording(db: Db, h: Hw, id: string, durationMs: number) {
  const r = await recordingOf(db, h, id);
  if (!r || r.deletedAt) return { error: "missing" as const };
  if (r.confirmedAt) return { ok: true as const };
  const size = await audioSize(r.path);
  if (size === null) return { error: "missing" as const };
  if (size > (r.itemId === null ? PAGE_MAX_BYTES : CARD_MAX_BYTES)) {
    await removeAudio([r.path]);
    await db.delete(s.homeworkRecordings).where(eq(s.homeworkRecordings.id, r.id));
    return { error: "size" as const };
  }
  await db
    .update(s.homeworkRecordings)
    .set({ confirmedAt: new Date(), bytes: size, durationMs: Math.max(0, Math.round(durationMs)) })
    .where(eq(s.homeworkRecordings.id, r.id));
  return { ok: true as const };
}

/** The parent's Right or Try again on a card's recording. */
export async function markRecording(db: Db, h: Hw, id: string, mark: "correct" | "wrong") {
  const r = await recordingOf(db, h, id);
  if (!r || r.itemId === null || h.submittedAt || expired(h)) return false;
  await db.update(s.homeworkRecordings).set({ parentMark: mark }).where(eq(s.homeworkRecordings.id, r.id));
  return true;
}

/**
 * Sends the recordings to the teacher: the page's recording, or every card (`cards`, the page's challenge cards)
 * recorded and marked; after a "redo", every card the teacher marked read again.
 */
export async function submitHomework(db: Db, h: Hw, cards: string[]) {
  if (expired(h)) return { error: "expired" as const };
  if (h.submittedAt) return { ok: true as const };
  const state = await audioState(db, h);
  if (h.audioMode === "page") {
    const page = state.latest.find((r) => r.itemId === null);
    const fresh = page && (h.review !== "redo" || !h.reviewedAt || new Date(page.createdAt) > h.reviewedAt);
    if (!fresh) return { error: "incomplete" as const };
  } else {
    const done = (item: string) => {
      const r = state.latest.find((x) => x.itemId === item);
      if (!r || !r.parentMark) return false;
      // A card the teacher asked for again counts once it has a recording made after that.
      return h.review !== "redo" || !h.reviewedAt || new Date(r.createdAt) > h.reviewedAt;
    };
    const asked = h.review === "redo" ? [...redoItems(state)] : cards;
    if (!asked.length || !asked.every(done)) return { error: "incomplete" as const };
  }
  const now = new Date();
  await db
    .update(s.homework)
    .set({ submittedAt: now, doneAt: h.doneAt ?? now })
    .where(eq(s.homework.id, h.id));
  return { ok: true as const };
}

export type ReviewInput = { review: "accepted" | "redo"; note: string; redoItems: string[] };

/**
 * The teacher's verdict on what was sent: accepted, or read again. On cards the teacher marks which cards; those
 * (and only those) open again on the link. The earlier recordings stay until the homework's recordings end.
 */
export async function reviewHomework(db: Db, h: Hw, input: ReviewInput) {
  const now = new Date();
  const state = await audioState(db, h);
  if (h.audioMode === "cards") {
    // Only this review's choice counts: every earlier mark is cleared, then the cards chosen now are marked.
    await db.update(s.homeworkRecordings).set({ redo: false }).where(eq(s.homeworkRecordings.homeworkId, h.id));
    // "Read again" with no card chosen asks for every card.
    const all = input.review === "redo" && !input.redoItems.length;
    const redo = state.latest
      .filter((r) => r.itemId && (all || input.redoItems.includes(r.itemId)))
      .map((r) => r.id);
    if (redo.length)
      await db.update(s.homeworkRecordings).set({ redo: true }).where(inArray(s.homeworkRecordings.id, redo));
  }
  const redo = input.review === "redo";
  await db
    .update(s.homework)
    .set({
      review: input.review,
      teacherNote: input.note.trim() || null,
      reviewedAt: now,
      ...(redo ? { submittedAt: null } : {}),
    })
    .where(eq(s.homework.id, h.id));
}

/** How many recordings one clean-up deletes at most, so it never slows the page it runs beside. */
const PURGE_BATCH = 25;

/**
 * Deletes, a few at a time, the recordings whose homework is past its days, and the uploads never finished after a
 * day; the rows stay with their marks (a never-finished one goes). Run beside pages that are opened often (the
 * homework list, a homework link, a new homework), so no scheduled job is needed.
 */
export async function purgeAudio(db: Db, now = new Date()) {
  const oldHomework = new Date(now.getTime() - HOMEWORK_AUDIO_DAYS * 86_400_000);
  const dayAgo = new Date(now.getTime() - 86_400_000);
  const due = await db
    .select({ id: s.homeworkRecordings.id, path: s.homeworkRecordings.path, confirmed: s.homeworkRecordings.confirmedAt })
    .from(s.homeworkRecordings)
    .innerJoin(s.homework, eq(s.homework.id, s.homeworkRecordings.homeworkId))
    .where(
      and(
        isNull(s.homeworkRecordings.deletedAt),
        or(
          lt(s.homework.createdAt, oldHomework),
          and(isNull(s.homeworkRecordings.confirmedAt), lt(s.homeworkRecordings.createdAt, dayAgo)),
        ),
      ),
    )
    .limit(PURGE_BATCH);
  if (!due.length) return 0;
  if (!(await removeAudio(due.map((d) => d.path)))) return 0;
  const never = due.filter((d) => !d.confirmed).map((d) => d.id);
  const kept = due.filter((d) => d.confirmed).map((d) => d.id);
  if (never.length) await db.delete(s.homeworkRecordings).where(inArray(s.homeworkRecordings.id, never));
  if (kept.length)
    await db.update(s.homeworkRecordings).set({ deletedAt: now }).where(inArray(s.homeworkRecordings.id, kept));
  return due.length;
}

/** The recording a link asks to hear, if it is this homework's and still kept. */
export async function heardRecording(db: Db, h: Hw, id: string) {
  const r = await recordingOf(db, h, id);
  return r && r.confirmedAt && !r.deletedAt ? r : null;
}
