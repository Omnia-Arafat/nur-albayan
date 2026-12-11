import "server-only";

import { createHash } from "node:crypto";
import { and, count, desc, eq, gt } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import type { Viewer } from "@/modules/auth/viewer";

import { isJpeg, saveImage } from "./images";
import { type IssueInput, type IssueStatus, MAX_IMAGE_BYTES, REPORTS_PER_HOUR } from "./shared";

/**
 * A hash of the sender's address: enough to cap a flood, without keeping it. Not the browser name: a sender
 * sets that freely, so changing it would start a new count.
 */
export const senderKey = (ip: string) => createHash("sha256").update(ip).digest("hex").slice(0, 32);

export type Created = { ok: true; number: number } | { ok: false; error: "busy" | "image" };

export async function createIssue(
  db: Db,
  input: IssueInput,
  viewer: Viewer | null,
  sender: string,
  /** Reports one sender may send in an hour (issues.perHour). */
  perHour = REPORTS_PER_HOUR,
): Promise<Created> {
  const [{ n }] = await db
    .select({ n: count() })
    .from(s.issueReports)
    .where(and(eq(s.issueReports.senderKey, sender), gt(s.issueReports.createdAt, new Date(Date.now() - 3600_000))));
  if (n >= perHour) return { ok: false, error: "busy" };

  let bytes: Uint8Array | null = null;
  if (input.image) {
    bytes = Buffer.from(input.image.split(",")[1], "base64");
    if (bytes.length > MAX_IMAGE_BYTES || !isJpeg(bytes)) return { ok: false, error: "image" };
  }
  const [row] = await db
    .insert(s.issueReports)
    .values({
      kind: input.kind,
      description: input.description,
      contact: input.contact || null,
      pageUrl: input.pageUrl,
      context: input.context,
      reporterProfileId: viewer?.profileId || null,
      reporterStudentId: viewer?.studentId ?? null,
      reporterRole: viewer?.roleKey ?? null,
      senderKey: sender,
    })
    .returning({ id: s.issueReports.id, number: s.issueReports.number });
  // A screenshot that cannot be kept does not lose the report.
  if (bytes && (await saveImage(row.id, bytes).catch(() => false)))
    await db
      .update(s.issueReports)
      .set({ imagePath: `${row.id}.jpg` })
      .where(eq(s.issueReports.id, row.id));
  return { ok: true, number: row.number };
}

export type IssueRow = {
  id: string;
  number: number;
  kind: string;
  status: IssueStatus;
  description: string;
  contact: string | null;
  pageUrl: string;
  context: Record<string, unknown>;
  reporter: string | null;
  reporterRole: string | null;
  hasImage: boolean;
  createdAt: string;
};

/** The newest reports first (the last 500). */
export async function listIssues(db: Db): Promise<IssueRow[]> {
  const rows = await db
    .select({
      r: s.issueReports,
      profileName: s.profiles.displayName,
      studentName: s.students.displayName,
    })
    .from(s.issueReports)
    .leftJoin(s.profiles, eq(s.profiles.id, s.issueReports.reporterProfileId))
    .leftJoin(s.students, eq(s.students.id, s.issueReports.reporterStudentId))
    .orderBy(desc(s.issueReports.createdAt))
    .limit(500);
  return rows.map(({ r, profileName, studentName }) => ({
    id: r.id,
    number: r.number,
    kind: r.kind,
    status: r.status,
    description: r.description,
    contact: r.contact,
    pageUrl: r.pageUrl,
    context: r.context,
    reporter: profileName ?? studentName ?? null,
    reporterRole: r.reporterRole,
    hasImage: Boolean(r.imagePath),
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function setIssueStatus(db: Db, id: string, status: IssueStatus) {
  const out = await db
    .update(s.issueReports)
    .set({ status, doneAt: status === "done" ? new Date() : null })
    .where(eq(s.issueReports.id, id))
    .returning({ id: s.issueReports.id });
  return out.length > 0;
}

export async function issueImagePath(db: Db, id: string) {
  const [r] = await db.select({ p: s.issueReports.imagePath }).from(s.issueReports).where(eq(s.issueReports.id, id));
  return r?.p ?? null;
}
