import { boolean, date, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { id, timestamps } from "./_columns";
import { profiles } from "./people";

/**
 * Homework: one book page set for one learner, who opens it from a link with no account. The link's token is the
 * only key; the learner is known by the name the teacher typed. It is done when the page's challenge (or the word game the teacher chose) is finished.
 */
export const homework = pgTable(
  "homework",
  {
    id: id(),
    /** The secret in the link (/hw/<token>): random, and never shown to anyone but the teacher who made it. */
    token: text("token").notNull().unique(),
    teacherProfileId: uuid("teacher_profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    studentName: text("student_name").notNull(),
    bookPage: integer("book_page").notNull(),
    /** What the learner plays on the page: its challenge, or one of the word games (ladder, boxes, wheel…). */
    game: text("game").notNull().default("challenge"),
    /** The last day to do it (the teacher's calendar day); after it, an undone homework is late. */
    dueOn: date("due_on").notNull(),
    doneAt: timestamp("done_at", { withTimezone: true }),
    /**
     * A recorded homework: "page" (the whole page in one recording) or "cards" (one recording per card, each marked
     * by the parent). "none" is a game or challenge with no voice. A recorded homework's link and recordings last
     * HOMEWORK_AUDIO_DAYS from its making.
     */
    audioMode: text("audio_mode").notNull().default("none"),
    /** The learner hears the recorded cards (the model's voice) on this homework's link; the teacher chooses. */
    cardSound: boolean("card_sound").notNull().default(false),
    /** When the learner sent the recordings to the teacher; cleared when the teacher asks for them again. */
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    /** The teacher's verdict on what was sent: "accepted" or "redo". */
    review: text("review"),
    teacherNote: text("teacher_note"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    ...timestamps(),
  },
  (t) => [index("homework_teacher_idx").on(t.teacherProfileId, t.createdAt)],
).enableRLS();

/**
 * One recording of a recorded homework: the whole page (itemId null) or one card (the lesson item's id). The file is
 * in the private homework-audio bucket at `path`; it counts once the server has seen it there (confirmedAt). A
 * card read again after the teacher asked keeps its earlier recording, as another row, until all are deleted with
 * the homework's recordings (deletedAt: the file is gone, the row stays with its marks).
 */
export const homeworkRecordings = pgTable(
  "homework_recordings",
  {
    id: id(),
    homeworkId: uuid("homework_id")
      .notNull()
      .references(() => homework.id, { onDelete: "cascade" }),
    itemId: text("item_id"),
    path: text("path").notNull().unique(),
    mime: text("mime").notNull(),
    bytes: integer("bytes"),
    durationMs: integer("duration_ms"),
    /** The parent's mark for a card: "correct" or "wrong" (as the challenge's Right and Try again). */
    parentMark: text("parent_mark"),
    /** The teacher asked for this card to be read again. */
    redo: boolean("redo").notNull().default(false),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    ...timestamps(),
  },
  (t) => [index("homework_recordings_hw_idx").on(t.homeworkId, t.createdAt)],
).enableRLS();
