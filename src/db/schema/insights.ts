import { date, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { id, timestamps } from "./_columns";
import { profiles } from "./people";

/**
 * A teacher's use of the site by day: seconds with the site open in front of them, and how many times they used
 * each tool ({ "board": 3, "teach.curtain": 1 }). One row per teacher and day; uploads add to it. Read only as
 * totals (the tool-usage page) and as the teacher's own facts (their card, the conditions of a message).
 */
export const teacherDays = pgTable(
  "teacher_days",
  {
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    seconds: integer("seconds").notNull().default(0),
    uses: jsonb("uses").$type<Record<string, number>>().notNull().default({}),
  },
  (t) => [primaryKey({ columns: [t.profileId, t.day] })],
).enableRLS();

/** Learners' use of each tool by day, as plain counts: nobody is named, most learners have no account. */
export const toolDays = pgTable(
  "tool_days",
  {
    day: date("day").notNull(),
    tool: text("tool").notNull(),
    uses: integer("uses").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.tool] })],
).enableRLS();

/** What a teacher tells about their teaching, on their settings page. Every answer is optional. */
export const teacherCards = pgTable("teacher_cards", {
  profileId: uuid("profile_id")
    .primaryKey()
    .references(() => profiles.id, { onDelete: "cascade" }),
  /** Where they teach: zoom, meet, teams, skype, whatsapp, inPerson, other (keys in modules/teachers/shared). */
  platforms: text("platforms").array().notNull().default([]),
  /** Their students' ages: under6, 6to9, 10to12, teens, adults. */
  ages: text("ages").array().notNull().default([]),
  studentsLanguage: text("students_language").notNull().default(""),
  contact: text("contact").notNull().default(""),
  /** How they heard of the site: friend, social, search, institution, other. */
  heardFrom: text("heard_from"),
  ...timestamps(),
}).enableRLS();

export const noticeDisplay = pgEnum("notice_display", ["popup", "banner"]);

/**
 * A message the admin writes to teachers. It goes once, when published, to the teachers who meet its conditions
 * at that moment (teacher_notice_deliveries); a teacher who meets them later does not get it.
 */
export const teacherNotices = pgTable("teacher_notices", {
  id: id(),
  bodyAr: text("body_ar").notNull(),
  bodyEn: text("body_en").notNull(),
  buttonAr: text("button_ar"),
  buttonEn: text("button_en"),
  buttonUrl: text("button_url"),
  display: noticeDisplay("display").notNull(),
  /** The conditions it was sent with, all of them met: [{ field, op, value, tool? }]. */
  conditions: jsonb("conditions").$type<unknown[]>().notNull().default([]),
  authorId: uuid("author_id").references(() => profiles.id, { onDelete: "set null" }),
  ...timestamps(),
}).enableRLS();

/** One teacher's copy of a message: when they saw it, pressed its button, or closed its banner. */
export const teacherNoticeDeliveries = pgTable(
  "teacher_notice_deliveries",
  {
    noticeId: uuid("notice_id")
      .notNull()
      .references(() => teacherNotices.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    seenAt: timestamp("seen_at", { withTimezone: true }),
    clickedAt: timestamp("clicked_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.noticeId, t.profileId] }), index().on(t.profileId)],
).enableRLS();
