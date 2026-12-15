import { z } from "zod";

/** The kinds of problem the form offers, in the order shown. */
export const ISSUE_KINDS = ["text", "sound", "layout", "game", "reader", "other"] as const;
export type IssueKind = (typeof ISSUE_KINDS)[number];
export const ISSUE_STATUSES = ["new", "working", "done"] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

/** Largest screenshot accepted (the page shrinks it to a JPEG well under this first). */
export const MAX_IMAGE_BYTES = 600 * 1024;
/** Reports one sender may make in an hour. */
export const REPORTS_PER_HOUR = 5;

const primitive = z.union([z.string().max(300), z.number(), z.boolean(), z.null()]);

/** What the form sends. The reporter's account is never part of it: the server reads it from the session. */
export const issueInput = z
  .object({
    kind: z.enum(ISSUE_KINDS),
    description: z.string().trim().max(2000).default(""),
    /** Older forms asked for an email; the reporter now comes from the session, so this is no longer sent. */
    contact: z.string().trim().max(200).optional(),
    pageUrl: z.string().trim().min(1).max(500),
    context: z.record(z.string().max(60), primitive).default({}),
    /** A JPEG as a data URL, if a screenshot was added. */
    image: z
      .string()
      .max(Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 40)
      .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/)
      .optional(),
    /** Left empty by people; filled by bots that fill every field. */
    website: z.string().max(200).optional(),
  })
  .refine((v) => v.kind !== "other" || v.description.length > 0, { path: ["description"], message: "required" })
  .refine((v) => Object.keys(v.context).length <= 40, { path: ["context"], message: "too many" });
export type IssueInput = z.infer<typeof issueInput>;
