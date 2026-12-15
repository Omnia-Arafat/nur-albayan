import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";

vi.mock("server-only", () => ({}));

const { setSetting, setStudentSetting, studentSettings } = await import("@/modules/settings/service");

const teacher = "00000000-0000-4000-8000-0000000000a1";
const room = "00000000-0000-4000-8000-0000000000c1";

describe("a teacher's settings for all readers, and for one student", () => {
  let db: Db;
  let kid: string;
  beforeAll(async () => {
    db = drizzle(new PGlite(), { schema: s }) as unknown as Db;
    await migrate(db as never, { migrationsFolder: "db/migrations" });
    await db.insert(s.roles).values([{ key: "teacher" }]);
    await db.insert(s.profiles).values([{ id: teacher, displayName: "T", roleKey: "teacher" }]);
    await db.insert(s.classrooms).values({ id: room, ownerTeacherId: teacher, name: "Room", joinCode: "ROOM01" });
    [{ id: kid }] = await db.insert(s.students).values({ displayName: "Kid" }).returning({ id: s.students.id });
  });

  it("gives a student their teacher's choice until the class or the student sets their own", async () => {
    expect((await setSetting(db, "teacher", teacher, "display.fontScale", "large")).ok).toBe(true);
    const font = async () => (await studentSettings(db, room, kid)).find((x) => x.key === "display.fontScale")!;
    expect(await font()).toMatchObject({ value: "large", fromClass: "large", own: false });
    await setSetting(db, "classroom", room, "display.fontScale", "normal");
    expect(await font()).toMatchObject({ value: "normal", own: false });
    await setStudentSetting(db, kid, "display.fontScale", "xlarge");
    expect(await font()).toMatchObject({ value: "xlarge", fromClass: "normal", own: true });
  });

  it("stamps the change so the student's devices take it, and takes it out again", async () => {
    const [row] = await db.select().from(s.students).where(eq(s.students.id, kid));
    expect(row.settings).toMatchObject({ "display.fontScale": "xlarge" });
    expect(row.prefsChangedAt).toBeInstanceOf(Date);
    await setStudentSetting(db, kid, "display.fontScale", null);
    const [after] = await db.select().from(s.students).where(eq(s.students.id, kid));
    expect(after.settings).not.toHaveProperty("display.fontScale");
  });

  it("refuses a wrong value, the device's own volume and a class-only setting", async () => {
    expect((await setStudentSetting(db, kid, "display.fontScale", "huge")).ok).toBe(false);
    expect((await setStudentSetting(db, kid, "sound.volume", 50)).ok).toBe(false);
    expect((await setStudentSetting(db, kid, "lesson.masteryCount", 3)).ok).toBe(false);
  });
});
