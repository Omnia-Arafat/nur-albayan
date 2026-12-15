import "server-only";

import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";

import shipped from "../../../seed/settings.json";
import { TIMER_MAX, TIMER_PRESETS } from "../teach/timer";
import { TEACH_HIDDEN, TEACH_TOOLS } from "../teach/tools";
import { DEVICE_SETTINGS } from "../progress/local";
import { LOCKABLE, LOCKED_KEY, TEXT_MAX } from "./shared";

export type Scope = (typeof s.settingScope.enumValues)[number];
export type Definition = typeof s.settingDefinitions.$inferSelect;

/**
 * Definitions this release ships that the database may not hold yet (seed/settings.json is only loaded by
 * db:seed), so a new setting works as soon as the site is deployed.
 */
const shippedDefs: Definition[] = (shipped as Partial<Definition>[]).map((d, i) => ({
  options: null,
  min: null,
  max: null,
  step: null,
  position: i,
  ...d,
})) as Definition[];

/** Settings an earlier release defined that nothing reads any more; a database seeded then may still hold them. */
const RETIRED = new Set([
  "lesson.manualAdvance",
  "gamification.dailyGoalLessons",
  "display.fontPreference",
  "lesson.repeatPolicy",
  "games.defaultMode",
  "games.defaultDifficulty",
  "lesson.spellButton",
]);

/** The stored definitions, plus any shipped one the database lacks, less the retired ones. */
async function definitions(db: Db): Promise<Definition[]> {
  const stored = (
    await db
      .select()
      .from(s.settingDefinitions)
      .orderBy(asc(s.settingDefinitions.group), asc(s.settingDefinitions.position))
  ).filter((d) => !RETIRED.has(d.key));
  const missing = shippedDefs.filter((d) => !stored.some((x) => x.key === d.key));
  if (!missing.length) return stored;
  return [...stored, ...missing].sort((a, b) => a.group.localeCompare(b.group) || a.position - b.position);
}

/** Setting definitions that may be set at a scope, in admin order, with the value stored there (if any). */
export async function settingsAt(db: Db, scope: Scope, scopeId: string | null) {
  const [defs, values] = await Promise.all([
    definitions(db),
    db
      .select()
      .from(s.settings)
      .where(and(eq(s.settings.scope, scope), scopeId ? eq(s.settings.scopeId, scopeId) : isNull(s.settings.scopeId))),
  ]);
  return defs
    .filter((d) => d.allowedScopes.includes(scope))
    .map((d) => {
      const v = values.find((x) => x.key === d.key);
      return { ...d, value: v ? v.value : d.defaultValue, isSet: Boolean(v) };
    });
}

/** Checks a value against its definition; returns the clean value or an error message. */
export function validate(def: Definition, value: unknown): { ok: true; value: unknown } | { ok: false; error: string } {
  switch (def.type) {
    case "boolean":
      return typeof value === "boolean" ? { ok: true, value } : { ok: false, error: "expected a boolean" };
    case "integer": {
      if (typeof value !== "number" || !Number.isInteger(value)) return { ok: false, error: "expected an integer" };
      if (def.min != null && value < def.min) return { ok: false, error: `at least ${def.min}` };
      if (def.max != null && value > def.max) return { ok: false, error: `at most ${def.max}` };
      return { ok: true, value };
    }
    case "string":
      return typeof value === "string" && value.trim().length <= TEXT_MAX
        ? { ok: true, value: value.trim() }
        : { ok: false, error: `expected a text of at most ${TEXT_MAX} characters` };
    case "enum":
      return typeof value === "string" && (def.options ?? []).includes(value)
        ? { ok: true, value }
        : { ok: false, error: `one of ${(def.options ?? []).join(", ")}` };
    default:
      if (def.key === TIMER_PRESETS)
        return Array.isArray(value) &&
          value.length >= 1 &&
          value.length <= 8 &&
          value.every((x) => Number.isInteger(x) && x >= 5 && x <= TIMER_MAX)
          ? { ok: true, value: [...new Set(value as number[])].sort((a, b) => a - b) }
          : { ok: false, error: `expected 1 to 8 times in seconds, from 5 to ${TIMER_MAX}` };
      if (def.key === TEACH_HIDDEN)
        return Array.isArray(value) && value.every((x) => (TEACH_TOOLS as readonly unknown[]).includes(x))
          ? { ok: true, value: [...new Set(value)] }
          : { ok: false, error: "expected a list of teaching tools" };
      if (def.key === LOCKED_KEY)
        return Array.isArray(value) && value.every((x) => (LOCKABLE as readonly unknown[]).includes(x))
          ? { ok: true, value: [...new Set(value)] }
          : { ok: false, error: "expected a list of settings a class may lock" };
      if (def.key === "games.hidden")
        return Array.isArray(value) && value.every((x) => typeof x === "string")
          ? { ok: true, value: [...new Set(value)] }
          : { ok: false, error: "expected a list of game keys" };
      return value === undefined ? { ok: false, error: "missing value" } : { ok: true, value };
  }
}

/** One platform-wide setting: the administrator's value, else the definition's default. */
export async function platformSetting(db: Db, key: string): Promise<unknown> {
  const [row] = await db
    .select({ value: s.settings.value })
    .from(s.settings)
    .where(and(eq(s.settings.scope, "platform"), isNull(s.settings.scopeId), eq(s.settings.key, key)));
  return row ? row.value : (await definitions(db)).find((d) => d.key === key)?.defaultValue;
}

/**
 * One setting as a class's students get it: the class's value, else its teacher's, else the platform's, else
 * the definition's default (what classSettingsFor and the catalog give a device, for one class).
 */
export async function classSetting(db: Db, classroomId: string, key: string): Promise<unknown> {
  const [room] = await db
    .select({ teacher: s.classrooms.ownerTeacherId })
    .from(s.classrooms)
    .where(eq(s.classrooms.id, classroomId));
  const rows = await db.select().from(s.settings).where(eq(s.settings.key, key));
  const at = (scope: Scope, id: string | null) => rows.find((r) => r.scope === scope && r.scopeId === id)?.value;
  return (
    at("classroom", classroomId) ??
    // A teacher's own group of readers is named by the teacher: their own settings are its teacher's.
    at("teacher", room ? room.teacher : classroomId) ??
    at("platform", null) ??
    (await definitions(db)).find((d) => d.key === key)?.defaultValue
  );
}

export async function setSetting(db: Db, scope: Scope, scopeId: string | null, key: string, value: unknown) {
  if (RETIRED.has(key)) return { ok: false as const, error: "unknown setting" };
  let [def] = await db.select().from(s.settingDefinitions).where(eq(s.settingDefinitions.key, key));
  if (!def) {
    // A setting this release added: store its definition first, since each value points to one.
    const ship = shippedDefs.find((d) => d.key === key);
    if (!ship) return { ok: false as const, error: "unknown setting" };
    await db.insert(s.settingDefinitions).values(ship).onConflictDoNothing({ target: s.settingDefinitions.key });
    def = ship;
  }
  if (!def.allowedScopes.includes(scope)) return { ok: false as const, error: `cannot be set for a ${scope}` };
  const v = validate(def, value);
  if (!v.ok) return v;
  await db
    .insert(s.settings)
    .values({ scope, scopeId, key, value: v.value as object })
    .onConflictDoUpdate({
      target: [s.settings.scope, s.settings.scopeId, s.settings.key],
      set: { value: sql`excluded.value`, updatedAt: sql`now()` },
    });
  return { ok: true as const, value: v.value };
}

/** Settings a teacher may set for one student: those the student may set for themselves, less the device's own. */
const forOneStudent = (d: Definition) =>
  d.allowedScopes.includes("student") && d.type !== "json" && !(DEVICE_SETTINGS as readonly string[]).includes(d.key);

/**
 * One student's settings for their teacher's report: each setting a teacher may set for them, with what the class
 * gives them (the class's value, else its teacher's, else the platform's, else the default) and the student's own
 * choice if they made one, which wins.
 */
export async function studentSettings(db: Db, classroomId: string, studentId: string) {
  const defs = (await definitions(db)).filter(forOneStudent);
  const [[room], [student]] = await Promise.all([
    db.select({ teacher: s.classrooms.ownerTeacherId }).from(s.classrooms).where(eq(s.classrooms.id, classroomId)),
    db.select({ settings: s.students.settings }).from(s.students).where(eq(s.students.id, studentId)),
  ]);
  const rows = defs.length
    ? await db
        .select()
        .from(s.settings)
        .where(
          inArray(
            s.settings.key,
            defs.map((d) => d.key),
          ),
        )
    : [];
  const at = (scope: Scope, id: string | null, key: string) =>
    rows.find((r) => r.scope === scope && r.scopeId === id && r.key === key)?.value;
  const own = student?.settings ?? {};
  return defs.map((d) => {
    const fromClass =
      at("classroom", classroomId, d.key) ??
      at("teacher", room ? room.teacher : classroomId, d.key) ??
      at("platform", null, d.key) ??
      d.defaultValue;
    const mine = Object.hasOwn(own, d.key);
    return {
      key: d.key,
      type: d.type,
      group: d.group,
      options: d.options,
      min: d.min,
      max: d.max,
      step: d.step,
      value: mine ? own[d.key] : fromClass,
      fromClass,
      own: mine,
    };
  });
}

/**
 * Sets one of a student's own settings for them (null takes it out, so the class's value applies again). It is
 * stamped as their latest change, so their devices take it at their next sync.
 */
export async function setStudentSetting(db: Db, studentId: string, key: string, value: unknown) {
  const def = (await definitions(db)).find((d) => d.key === key);
  if (!def || !forOneStudent(def)) return { ok: false as const, error: "not a setting for one student" };
  if (value === null) {
    await db
      .update(s.students)
      .set({ settings: sql`${s.students.settings} - ${key}`, prefsChangedAt: new Date() })
      .where(eq(s.students.id, studentId));
    return { ok: true as const, value: null };
  }
  const v = validate(def, value);
  if (!v.ok) return v;
  await db
    .update(s.students)
    .set({
      settings: sql`${s.students.settings} || ${JSON.stringify({ [key]: v.value })}::jsonb`,
      prefsChangedAt: new Date(),
    })
    .where(eq(s.students.id, studentId));
  return { ok: true as const, value: v.value };
}
