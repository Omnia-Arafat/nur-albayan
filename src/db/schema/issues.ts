import { index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { id, timestamps } from "./_columns";
import { profiles, students } from "./people";

export const issueKind = pgEnum("issue_kind", ["text", "sound", "layout", "game", "reader", "other"]);
export const issueStatus = pgEnum("issue_status", ["new", "working", "done"]);

/**
 * "Report a problem", sent from the button at the foot of every page. Anyone may send one (most learners have no
 * account); the reporter's account is set only by the server, never by the form. The screenshot lives in a private
 * storage bucket; the row keeps its path.
 */
export const issueReports = pgTable(
  "issue_reports",
  {
    id: id(),
    /** The short number the reporter is told ("report 42"). */
    number: integer("number").generatedAlwaysAsIdentity(),
    kind: issueKind("kind").notNull(),
    description: text("description").notNull().default(""),
    contact: text("contact"),
    pageUrl: text("page_url").notNull(),
    /** Where in the book or games, the device and browser, and the reading settings, as the page saw them. */
    context: jsonb("context").$type<Record<string, unknown>>().notNull().default({}),
    reporterProfileId: uuid("reporter_profile_id").references(() => profiles.id, { onDelete: "set null" }),
    reporterStudentId: uuid("reporter_student_id").references(() => students.id, { onDelete: "set null" }),
    reporterRole: text("reporter_role"),
    imagePath: text("image_path"),
    status: issueStatus("status").notNull().default("new"),
    /** A hash of the sender's address and browser, to cap how many reports one sender makes an hour. */
    senderKey: text("sender_key").notNull(),
    doneAt: timestamp("done_at", { withTimezone: true }),
    ...timestamps(),
  },
  (t) => [
    index("issue_reports_status_idx").on(t.status, t.createdAt),
    index("issue_reports_sender_idx").on(t.senderKey, t.createdAt),
  ],
).enableRLS();
