import "server-only";

import { randomBytes } from "node:crypto";

import { and, desc, eq, isNull } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";

import {
  AUDIO_MODES,
  HOMEWORK_GAMES,
  type AudioMode,
  type HomeworkGame,
  type HomeworkInput,
  type HomeworkRow,
} from "./shared";

/** A link secret no one can guess: 16 random bytes in URL-safe base64 (22 characters). */
const newToken = () => randomBytes(16).toString("base64url");

const row = (h: typeof s.homework.$inferSelect): HomeworkRow => ({
  token: h.token,
  studentName: h.studentName,
  bookPage: h.bookPage,
  game: (HOMEWORK_GAMES as readonly string[]).includes(h.game) ? (h.game as HomeworkGame) : "challenge",
  dueOn: h.dueOn,
  doneAt: h.doneAt?.toISOString() ?? null,
  createdAt: h.createdAt.toISOString(),
  audioMode: (AUDIO_MODES as readonly string[]).includes(h.audioMode) ? (h.audioMode as AudioMode) : "none",
  cardSound: h.cardSound,
  submittedAt: h.submittedAt?.toISOString() ?? null,
  review: h.review === "accepted" || h.review === "redo" ? h.review : null,
});

/** Sets a page as homework. A recorded one needs somewhere to keep the recordings (see audio-store). */
export async function createHomework(
  db: Db,
  teacherProfileId: string,
  input: Omit<HomeworkInput, "cardSound"> & { cardSound?: boolean },
) {
  const [h] = await db
    .insert(s.homework)
    .values({ ...input, teacherProfileId, token: newToken() })
    .returning();
  return row(h);
}

/** Every homework a teacher set, newest first. */
export async function homeworkOf(db: Db, teacherProfileId: string) {
  const all = await db
    .select()
    .from(s.homework)
    .where(eq(s.homework.teacherProfileId, teacherProfileId))
    .orderBy(desc(s.homework.createdAt));
  return all.map(row);
}

/** Whether a name typed on a homework is this learner's name, ignoring case and extra spaces. */
export const sameLearner = (typed: string, name: string) => {
  const key = (x: string) => x.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase();
  return key(typed) === key(name);
};

/** The homework a link opens, or null for a token that is not one. */
export async function homeworkByToken(db: Db, token: string) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  const [h] = await db.select().from(s.homework).where(eq(s.homework.token, token));
  return h ? row(h) : null;
}

/** Marks the homework done the first time its challenge is finished; later finishes keep the first time. */
export async function markHomeworkDone(db: Db, token: string) {
  const [h] = await db
    .update(s.homework)
    .set({ doneAt: new Date() })
    .where(and(eq(s.homework.token, token), isNull(s.homework.doneAt)))
    .returning({ token: s.homework.token });
  return Boolean(h) || Boolean(await homeworkByToken(db, token));
}
