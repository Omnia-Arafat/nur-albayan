import "server-only";

import { sql } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";

import { isTool } from "./tools";

export const today = (now = new Date()) => now.toISOString().slice(0, 10);

/** Keeps only known tools with a sensible count, so a forged request cannot fill the tables with junk. */
export function cleanUses(uses: Record<string, number>): Record<string, number> {
  return Object.fromEntries(
    Object.entries(uses)
      .filter(([k, n]) => isTool(k) && Number.isInteger(n) && n > 0)
      .map(([k, n]) => [k, Math.min(n, 200)]),
  );
}

/** Adds a teacher's minute of use to today's row: seconds and each tool's count go up. */
export async function addTeacherUse(db: Db, profileId: string, seconds: number, uses: Record<string, number>) {
  if (!seconds && !Object.keys(uses).length) return;
  await db
    .insert(s.teacherDays)
    .values({ profileId, day: today(), seconds, uses })
    .onConflictDoUpdate({
      target: [s.teacherDays.profileId, s.teacherDays.day],
      set: {
        seconds: sql`${s.teacherDays.seconds} + excluded.seconds`,
        uses: sql`(
          select coalesce(jsonb_object_agg(k, coalesce((${s.teacherDays.uses} ->> k)::int, 0)
            + coalesce((excluded.uses ->> k)::int, 0)), '{}'::jsonb)
          from (select jsonb_object_keys(${s.teacherDays.uses}) as k
                union select jsonb_object_keys(excluded.uses)) as keys
        )`,
      },
    });
}

/** Adds learners' uses to today's counts, one row per tool. */
export async function addLearnerUse(db: Db, uses: Record<string, number>) {
  const rows = Object.entries(uses).map(([tool, n]) => ({ day: today(), tool, uses: n }));
  if (!rows.length) return;
  await db
    .insert(s.toolDays)
    .values(rows)
    .onConflictDoUpdate({
      target: [s.toolDays.day, s.toolDays.tool],
      set: { uses: sql`${s.toolDays.uses} + excluded.uses` },
    });
}
