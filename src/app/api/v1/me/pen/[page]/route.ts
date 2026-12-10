import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "@/db/client";
import * as s from "@/db/schema";
import { body, guard, privateJson, problem } from "@/lib/api";
import { getViewer } from "@/modules/auth/viewer";
import { isStaff } from "@/modules/teach/service";

/** One pen stroke as the page draws it (points are shares of the page's size). */
const stroke = z.object({
  ink: z.string().max(64),
  erase: z.boolean().optional(),
  pts: z.array(z.number().min(-1).max(2)).max(20_000),
});
const page = z.string().regex(/^\d{1,4}$/);

/** A teacher's drawing on one page, kept in their account. Anyone else keeps theirs on the device ({ kept: false }). */
export async function GET(_req: Request, ctx: RouteContext<"/api/v1/me/pen/[page]">) {
  const p = page.safeParse((await ctx.params).page);
  if (!p.success) return problem(400, "Invalid page");
  const db = await getDb();
  const viewer = await getViewer(db);
  if (!viewer || !isStaff(viewer)) return privateJson({ kept: false, strokes: null });
  const [row] = await db
    .select({ strokes: s.teacherPens.strokes })
    .from(s.teacherPens)
    .where(and(eq(s.teacherPens.profileId, viewer.profileId), eq(s.teacherPens.page, p.data)));
  return privateJson({ kept: true, strokes: row?.strokes ?? null });
}

/** Saves a teacher's drawing on one page; an empty drawing is removed. */
export async function PUT(req: Request, ctx: RouteContext<"/api/v1/me/pen/[page]">) {
  const p = page.safeParse((await ctx.params).page);
  if (!p.success) return problem(400, "Invalid page");
  const g = await guard("reports.view");
  if (g.error) return g.error;
  const b = await body(req, z.object({ strokes: z.array(stroke).max(2_000) }));
  if (b.error) return b.error;
  const where = and(eq(s.teacherPens.profileId, g.viewer.profileId), eq(s.teacherPens.page, p.data));
  if (!b.data.strokes.length) await g.db.delete(s.teacherPens).where(where);
  else
    await g.db
      .insert(s.teacherPens)
      .values({ profileId: g.viewer.profileId, page: p.data, strokes: b.data.strokes })
      .onConflictDoUpdate({
        target: [s.teacherPens.profileId, s.teacherPens.page],
        set: { strokes: b.data.strokes, updatedAt: new Date() },
      });
  return privateJson({ ok: true });
}
