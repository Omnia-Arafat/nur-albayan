import { z } from "zod";

import { isTool } from "@/modules/usage/tools";

/* ---------- the teacher's card ---------- */

export const PLATFORMS = ["zoom", "meet", "teams", "skype", "whatsapp", "inPerson", "other"] as const;
/** The ones the form offers: Skype has closed, but answers saved with it still read. */
export const OFFERED_PLATFORMS = PLATFORMS.filter((p) => p !== "skype");
export const AGES = ["under6", "6to9", "10to12", "teens", "adults"] as const;
export const HEARD_FROM = ["friend", "social", "search", "institution", "other"] as const;

export const teacherCardInput = z.object({
  platforms: z.array(z.enum(PLATFORMS)).max(PLATFORMS.length),
  ages: z.array(z.enum(AGES)).max(AGES.length),
  studentsLanguage: z.string().trim().max(80),
  contact: z.string().trim().max(120),
  heardFrom: z.enum(HEARD_FROM).nullable(),
});
export type TeacherCardInput = z.infer<typeof teacherCardInput>;

export const EMPTY_CARD: TeacherCardInput = {
  platforms: [],
  ages: [],
  studentsLanguage: "",
  contact: "",
  heardFrom: null,
};

/* ---------- what is known of each teacher ---------- */

/** One teacher as the admin sees them: what they wrote, and what the site counts. */
export type TeacherFacts = {
  id: string;
  name: string;
  joinedAt: string;
  classes: number;
  students: number;
  /** Seconds with the site open in front of them, in all and in the last 30 days. */
  seconds: number;
  seconds30: number;
  /** The last day they used the site (YYYY-MM-DD), if any. */
  lastActive: string | null;
  /** Each tool's uses in all, and every tool's together in the last 30 days. */
  uses: Record<string, number>;
  uses30: number;
  card: TeacherCardInput | null;
};

/* ---------- the conditions of a message ---------- */

export const FIELDS = [
  "hours",
  "hours30",
  "students",
  "classes",
  "toolUses",
  "uses30",
  "daysAway",
  "daysJoined",
] as const;
export type Field = (typeof FIELDS)[number];

export const condition = z
  .object({
    field: z.enum(FIELDS),
    op: z.enum(["gte", "lte"]),
    value: z.number().int().min(0).max(100_000),
    tool: z.string().max(40).optional(),
  })
  .refine((c) => c.field !== "toolUses" || (c.tool != null && isTool(c.tool)), { message: "pick a tool" });
export type Condition = z.infer<typeof condition>;

const DAY = 86_400_000;
const daysSince = (iso: string, now: number) => Math.floor((now - Date.parse(iso)) / DAY);

/** The number a condition looks at, for one teacher. */
export function factValue(f: TeacherFacts, c: Condition, now = Date.now()): number {
  switch (c.field) {
    case "hours":
      return f.seconds / 3600;
    case "hours30":
      return f.seconds30 / 3600;
    case "students":
      return f.students;
    case "classes":
      return f.classes;
    case "toolUses":
      return f.uses[c.tool ?? ""] ?? 0;
    case "uses30":
      return f.uses30;
    case "daysAway":
      // Never used since joining: away since the day they joined.
      return daysSince(f.lastActive ?? f.joinedAt, now);
    case "daysJoined":
      return daysSince(f.joinedAt, now);
  }
}

/** True when the teacher meets every condition (no conditions: every teacher). */
export const meets = (f: TeacherFacts, conditions: Condition[], now = Date.now()) =>
  conditions.every((c) => {
    const v = factValue(f, c, now);
    return c.op === "gte" ? v >= c.value : v <= c.value;
  });

/* ---------- a message ---------- */

/** A link the button may open: a page of this site (/ar/board) or a secure address. */
const link = z
  .string()
  .trim()
  .max(500)
  .refine((u) => /^\/(?!\/)/.test(u) || /^https:\/\/[^\s]+$/.test(u), { message: "a site path or an https link" });

export const noticeInput = z
  .object({
    bodyAr: z.string().trim().max(2000),
    bodyEn: z.string().trim().max(2000),
    buttonAr: z.string().trim().max(60),
    buttonEn: z.string().trim().max(60),
    buttonUrl: z.union([z.literal(""), link]),
    display: z.enum(["popup", "banner"]),
    conditions: z.array(condition).max(10),
    /** Particular teachers by id: when any are named, the message goes to them alone and the conditions are not used. */
    to: z.array(z.string().uuid()).max(200),
  })
  .refine((n) => n.bodyAr || n.bodyEn, { message: "write the message", path: ["bodyAr"] })
  .refine((n) => !n.buttonUrl || n.buttonAr || n.buttonEn, { message: "name the button", path: ["buttonAr"] });
export type NoticeInput = z.infer<typeof noticeInput>;

/** The teachers a message goes to: the named ones, or else those who meet every condition. */
export const recipients = (teachers: TeacherFacts[], n: Pick<NoticeInput, "conditions" | "to">) =>
  n.to.length ? teachers.filter((f) => n.to.includes(f.id)) : teachers.filter((f) => meets(f, n.conditions));

/**
 * A message's conditions column holds either its conditions or, for one sent to particular teachers, one
 * `{ teacher: id }` entry per teacher (so no new column is needed). These two read and write that column.
 */
export const storedConditions = (n: Pick<NoticeInput, "conditions" | "to">): unknown[] =>
  n.to.length ? n.to.map((teacher) => ({ teacher })) : n.conditions;
export function readConditions(stored: unknown[]): Pick<NoticeInput, "conditions" | "to"> {
  const to = stored.flatMap((c) =>
    c && typeof c === "object" && typeof (c as { teacher?: unknown }).teacher === "string"
      ? [(c as { teacher: string }).teacher]
      : [],
  );
  return to.length ? { conditions: [], to } : { conditions: stored as Condition[], to: [] };
}

/** A message as a teacher gets it, in their language (the other language when theirs is empty). */
export type TeacherNotice = {
  id: string;
  body: string;
  button: { label: string; url: string } | null;
  display: "popup" | "banner";
  sentAt: string;
  seen: boolean;
  closed: boolean;
};

export function inLocale(
  n: { bodyAr: string; bodyEn: string; buttonAr: string | null; buttonEn: string | null; buttonUrl: string | null },
  locale: string,
) {
  const ar = locale === "ar";
  const body = (ar ? n.bodyAr || n.bodyEn : n.bodyEn || n.bodyAr) ?? "";
  const label = ar ? n.buttonAr || n.buttonEn : n.buttonEn || n.buttonAr;
  return { body, button: n.buttonUrl && label ? { label, url: n.buttonUrl } : null };
}
