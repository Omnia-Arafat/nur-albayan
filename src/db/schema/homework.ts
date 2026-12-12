import { date, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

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
    ...timestamps(),
  },
  (t) => [index("homework_teacher_idx").on(t.teacherProfileId, t.createdAt)],
).enableRLS();
