import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { type Condition, meets, noticeInput, type TeacherFacts } from "@/modules/teachers/shared";

vi.mock("server-only", () => ({}));

const { addTeacherUse, addLearnerUse, cleanUses } = await import("@/modules/usage/service");
const { teacherFacts, publishNotice, myNotices, markNotice, listNotices, usageSummary } =
  await import("@/modules/teachers/service");

const facts = (over: Partial<TeacherFacts> = {}): TeacherFacts => ({
  id: "t",
  name: "T",
  joinedAt: "2026-01-01T00:00:00Z",
  classes: 1,
  students: 12,
  seconds: 20 * 3600,
  seconds30: 3600,
  lastActive: "2026-03-01",
  uses: { board: 3 },
  uses30: 3,
  card: null,
  ...over,
});
const now = Date.parse("2026-03-15T12:00:00Z");

describe("message conditions", () => {
  it("needs every condition", () => {
    const hours: Condition = { field: "hours", op: "gte", value: 20 };
    const neverPen: Condition = { field: "toolUses", tool: "pen", op: "lte", value: 0 };
    expect(meets(facts(), [hours, neverPen], now)).toBe(true);
    expect(meets(facts({ uses: { pen: 1 } }), [hours, neverPen], now)).toBe(false);
    expect(meets(facts({ seconds: 3600 }), [hours], now)).toBe(false);
    expect(meets(facts(), [], now)).toBe(true);
  });
  it("counts days away from the last day on the site, or from joining", () => {
    const away: Condition = { field: "daysAway", op: "gte", value: 14 };
    expect(meets(facts(), [away], now)).toBe(true);
    expect(meets(facts({ lastActive: "2026-03-10" }), [away], now)).toBe(false);
    expect(meets(facts({ lastActive: null, joinedAt: "2026-03-14T00:00:00Z" }), [away], now)).toBe(false);
  });
  it("checks a message before it is sent", () => {
    const ok = {
      bodyAr: "",
      bodyEn: "",
      buttonAr: "",
      buttonEn: "",
      buttonUrl: "",
      display: "popup",
      conditions: [],
      to: [],
    };
    expect(noticeInput.safeParse(ok).success).toBe(false);
    expect(noticeInput.safeParse({ ...ok, bodyAr: "x" }).success).toBe(true);
    expect(noticeInput.safeParse({ ...ok, bodyAr: "x", buttonUrl: "/ar/teacher" }).success).toBe(false);
    expect(noticeInput.safeParse({ ...ok, bodyAr: "x", buttonAr: "y", buttonUrl: "/ar/teacher" }).success).toBe(true);
    expect(noticeInput.safeParse({ ...ok, bodyAr: "x", buttonAr: "y", buttonUrl: "javascript:alert(1)" }).success).toBe(
      false,
    );
    expect(noticeInput.safeParse({ ...ok, bodyAr: "x", buttonAr: "y", buttonUrl: "//evil.example" }).success).toBe(
      false,
    );
    const toolCond = { field: "toolUses", op: "gte", value: 1, tool: "nope" };
    expect(noticeInput.safeParse({ ...ok, bodyAr: "x", conditions: [toolCond] }).success).toBe(false);
  });
});

describe("usage counts and messages", () => {
  let db: Db;
  const a = crypto.randomUUID();
  const b = crypto.randomUUID();
  beforeAll(async () => {
    db = drizzle(new PGlite(), { schema: s }) as unknown as Db;
    await migrate(db as never, { migrationsFolder: "db/migrations" });
    await db.insert(s.roles).values([{ key: "teacher" }]);
    await db.insert(s.profiles).values([
      { id: a, displayName: "A", roleKey: "teacher" },
      { id: b, displayName: "B", roleKey: "teacher" },
    ]);
  }, 60_000);

  it("adds each minute's report to the teacher's day, tool by tool", async () => {
    await addTeacherUse(db, a, 60, cleanUses({ board: 1, "teach.pen": 2, junk: 5 }));
    await addTeacherUse(db, a, 30, cleanUses({ board: 2, "game.xo": 1 }));
    const [row] = await db.select().from(s.teacherDays).where(eq(s.teacherDays.profileId, a));
    expect(row.seconds).toBe(90);
    expect(row.uses).toEqual({ board: 3, "teach.pen": 2, "game.xo": 1 });
    await addLearnerUse(db, { album: 2 });
    await addLearnerUse(db, { album: 1 });
    const [l] = await db.select().from(s.toolDays);
    expect(l.uses).toBe(3);
    const sum = await usageSummary(db);
    const board = sum.tools.find((x) => x.tool === "board")!;
    // One teacher is under the smallest group shown.
    expect(board.teachers).toBeNull();
    expect(board.teacherUses).toBe(3);
    expect(sum.tools.find((x) => x.tool === "album")!.learnerUses).toBe(3);
  });

  it("sends a message once, to the teachers who meet its conditions now", async () => {
    const f = await teacherFacts(db);
    expect(f.find((x) => x.id === a)!.uses.board).toBe(3);
    const sent = await publishNotice(db, a, {
      bodyAr: "مرحبا",
      bodyEn: "Hello",
      buttonAr: "",
      buttonEn: "",
      buttonUrl: "",
      display: "banner",
      conditions: [{ field: "toolUses", tool: "board", op: "gte", value: 1 }],
      to: [],
    });
    expect(sent).toBe(1);
    expect(await myNotices(db, b, "en")).toEqual([]);
    const [n] = await myNotices(db, a, "en");
    expect(n.body).toBe("Hello");
    expect(await markNotice(db, a, n.id, "close")).toBe(true);
    const [row] = await listNotices(db);
    expect(row).toMatchObject({ sent: 1, seen: 1, clicked: 0, to: [] });
  });

  it("sends a message to a teacher by name, whatever the conditions say", async () => {
    const sent = await publishNotice(db, a, {
      bodyAr: "",
      bodyEn: "Just you",
      buttonAr: "",
      buttonEn: "",
      buttonUrl: "",
      display: "popup",
      conditions: [{ field: "toolUses", tool: "board", op: "gte", value: 1 }],
      to: [b],
    });
    expect(sent).toBe(1);
    expect((await myNotices(db, b, "en"))[0].body).toBe("Just you");
    expect((await myNotices(db, a, "en")).map((n) => n.body)).not.toContain("Just you");
    const row = (await listNotices(db)).find((n) => n.bodyEn === "Just you")!;
    expect(row).toMatchObject({ to: [b], conditions: [], sent: 1 });
  });
});
