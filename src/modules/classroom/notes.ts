import "server-only";

import { and, asc, eq } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";

export type TeacherNote = { bookPage: number; rating: number | null; body: string; updatedAt: string };

/** A student's notes, in book order. */
export async function studentNotes(db: Db, studentId: string): Promise<TeacherNote[]> {
  const rows = await db
    .select({ n: s.teacherNotes, page: s.lessons.bookPage })
    .from(s.teacherNotes)
    .innerJoin(s.lessons, eq(s.lessons.id, s.teacherNotes.lessonId))
    .where(eq(s.teacherNotes.studentId, studentId))
    .orderBy(asc(s.lessons.bookPage));
  return rows.map(({ n, page }) => ({
    bookPage: page,
    rating: n.rating,
    body: n.body,
    updatedAt: n.updatedAt.toISOString(),
  }));
}

/**
 * Saves the note on one page (rating 1-5 or none, and text). An empty note with no rating is removed.
 * False when there is no such page.
 */
export async function saveNote(
  db: Db,
  {
    studentId,
    bookPage,
    authorId,
    rating,
    body,
  }: { studentId: string; bookPage: number; authorId: string; rating: number | null; body: string },
): Promise<TeacherNote | null | false> {
  const [lesson] = await db.select({ id: s.lessons.id }).from(s.lessons).where(eq(s.lessons.bookPage, bookPage));
  if (!lesson) return false;
  const where = and(eq(s.teacherNotes.studentId, studentId), eq(s.teacherNotes.lessonId, lesson.id));
  if (rating === null && !body.trim()) {
    await db.delete(s.teacherNotes).where(where);
    return null;
  }
  const [row] = await db
    .insert(s.teacherNotes)
    .values({ studentId, lessonId: lesson.id, authorId, rating, body })
    .onConflictDoUpdate({
      target: [s.teacherNotes.studentId, s.teacherNotes.lessonId],
      set: { authorId, rating, body, updatedAt: new Date() },
    })
    .returning();
  return { bookPage, rating: row.rating, body: row.body, updatedAt: row.updatedAt.toISOString() };
}
