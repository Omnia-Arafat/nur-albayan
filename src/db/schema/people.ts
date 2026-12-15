import { boolean, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { id, timestamps } from "./_columns";
import { translationsForKey } from "./_i18n";
import { locales } from "./platform";

/** admin, teacher, student. What each can do is in role_permissions. */
export const roles = pgTable("roles", {
  key: text("key").primaryKey(),
  position: integer("position").notNull().default(0),
}).enableRLS();

export const rolesI18n = translationsForKey("roles_i18n", () => roles.key, {
  label: text("label").notNull(),
});

export const permissions = pgTable("permissions", {
  key: text("key").primaryKey(),
}).enableRLS();

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleKey: text("role_key")
      .notNull()
      .references(() => roles.key, { onDelete: "cascade", onUpdate: "cascade" }),
    permissionKey: text("permission_key")
      .notNull()
      .references(() => permissions.key, { onDelete: "cascade", onUpdate: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.roleKey, t.permissionKey] })],
).enableRLS();

export const profileStatus = pgEnum("profile_status", ["active", "disabled"]);

/**
 * A signed-in person. id = auth.users.id (foreign key added in the RLS migration,
 * because auth.users lives in Supabase's auth schema).
 * Nobody needs one to use the site: anonymous learners never get a row here.
 */
export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey(),
  displayName: text("display_name").notNull(),
  locale: text("locale").references(() => locales.code, { onUpdate: "cascade" }),
  roleKey: text("role_key")
    .notNull()
    .references(() => roles.key, { onUpdate: "cascade" }),
  status: profileStatus("status").notNull().default("active"),
  ...timestamps(),
}).enableRLS();

export const avatarKind = pgEnum("avatar_kind", ["letter", "icon", "asset"]);

export const avatars = pgTable("avatars", {
  id: id(),
  kind: avatarKind("kind").notNull(),
  /** letter: one letter of the alphabet, drawn as the book's letter tile; icon: a key in seed/icons.json. */
  value: text("value"),
  /** Locked until the learner earns this badge; null = always available. */
  unlockBadgeKey: text("unlock_badge_key"),
  position: integer("position").notNull().default(0),
}).enableRLS();

export const avatarColors = pgTable("avatar_colors", {
  id: id(),
  tokenKey: text("token_key").notNull().unique(),
  position: integer("position").notNull().default(0),
}).enableRLS();

/**
 * A learner known to the server. Anonymous learners live only on their device until
 * they sign up (profile_id) or a teacher adds them (username + PIN); the device's
 * progress is then uploaded and claimed.
 */
export const students = pgTable("students", {
  id: id(),
  profileId: uuid("profile_id")
    .unique()
    .references(() => profiles.id, { onDelete: "set null" }),
  displayName: text("display_name").notNull(),
  avatarId: uuid("avatar_id").references(() => avatars.id, { onDelete: "set null" }),
  avatarColorId: uuid("avatar_color_id").references(() => avatarColors.id, { onDelete: "set null" }),
  useFirstLetter: boolean("use_first_letter").notNull().default(false),
  username: text("username").unique(),
  pinHash: text("pin_hash"),
  createdByTeacherId: uuid("created_by_teacher_id").references(() => profiles.id, {
    onDelete: "set null",
  }),
  /** The device-local profile this student was claimed from. */
  deviceProfileId: text("device_profile_id").unique(),
  /**
   * The account that keeps this reader: a teacher or an admin whose device holds readers of its own (not a class
   * student, and not an account of its own). Each reader on that device is one such student, found by its device id.
   */
  keptByProfileId: uuid("kept_by_profile_id").references(() => profiles.id, { onDelete: "cascade" }),
  claimedAt: timestamp("claimed_at", { withTimezone: true }),
  /**
   * The learner's own choices from their device, so another device opens the same way: settings (sound on,
   * dark mode, letter colours... not the volume, which belongs to the device), with the time of the last
   * change so the newer side wins.
   */
  settings: jsonb("settings").$type<Record<string, unknown>>().notNull().default({}),
  prefsChangedAt: timestamp("prefs_changed_at", { withTimezone: true }),
  /** The last placement test: { at, start, right, total }. */
  placement: jsonb("placement").$type<{ at: string; start: number; right: number; total: number }>(),
  /** The highest rung count reached in the ladder game (the ladder badge counts these). */
  ladderPeaks: integer("ladder_peaks").notNull().default(0),
  /** Best round score in the treasure and fishing games, by game and page ("treasure:5"); each key keeps its highest. */
  gameBest: jsonb("game_best").$type<Record<string, number>>().notNull().default({}),
  /**
   * Lesson challenges left half read, by book page, so the learner goes on from any device: { deck, i, reads, at }.
   * A finished one stays a short while as an empty deck, so an older copy on another device does not bring it back.
   */
  drafts: jsonb("drafts").$type<Record<string, unknown>>().notNull().default({}),
  ...timestamps(),
}).enableRLS();

/** A teacher's pen drawing on one page of the book, so it follows them from the device they prepare on to the class. */
export const teacherPens = pgTable(
  "teacher_pens",
  {
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    page: text("page").notNull(),
    strokes: jsonb("strokes").$type<unknown[]>().notNull().default([]),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.profileId, t.page] })],
).enableRLS();

export const classrooms = pgTable("classrooms", {
  id: id(),
  ownerTeacherId: uuid("owner_teacher_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  joinCode: text("join_code").notNull().unique(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  ...timestamps(),
}).enableRLS();

export const classroomMembers = pgTable(
  "classroom_members",
  {
    classroomId: uuid("classroom_id")
      .notNull()
      .references(() => classrooms.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.classroomId, t.studentId] })],
).enableRLS();
