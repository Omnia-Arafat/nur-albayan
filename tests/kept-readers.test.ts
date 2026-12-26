import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { newProfile } from "@/modules/progress/local";

vi.mock("server-only", () => ({}));

const { keepReader, keptReaders } = await import("@/modules/progress/claim");

const a = "00000000-0000-4000-8000-0000000000a1";
const b = "00000000-0000-4000-8000-0000000000b1";
const reader = (id: string, name: string) => newProfile(id, name, { kind: "letter", value: name[0] }, "color.pill.sky");

describe("readers kept in a teacher's account", () => {
  let db: Db;
  beforeAll(async () => {
    db = drizzle(new PGlite(), { schema: s }) as unknown as Db;
    await migrate(db as never, { migrationsFolder: "db/migrations" });
    await db.insert(s.roles).values([{ key: "teacher" }]);
    await db.insert(s.profiles).values([
      { id: a, displayName: "A", roleKey: "teacher" },
      { id: b, displayName: "B", roleKey: "teacher" },
    ]);
  }, 120_000);

  it("keeps each reader of the device once, found again by its device id", async () => {
    const first = await keepReader(db, a, reader("dev-1", "Omar"));
    const again = await keepReader(db, a, reader("dev-1", "Omar"));
    const other = await keepReader(db, a, reader("dev-2", "Hind"));
    expect(first?.studentId).toBe(again?.studentId);
    expect(other?.studentId).not.toBe(first?.studentId);
    const kept = await keptReaders(db, a);
    expect(kept.map((k) => k.profile.id).sort()).toEqual(["dev-1", "dev-2"]);
  });

  it("takes the name the teacher gives the reader on the device", async () => {
    await keepReader(db, a, reader("dev-1", "Omar Ali"));
    const [row] = await db.select().from(s.students).where(eq(s.students.deviceProfileId, "dev-1"));
    expect(row.displayName).toBe("Omar Ali");
  });

  it("never hands one account's reader, or a class student, to another account", async () => {
    expect(await keepReader(db, b, reader("dev-1", "Omar"))).toBeNull();
    expect(await keptReaders(db, b)).toEqual([]);
    await db.insert(s.students).values({ displayName: "Class kid", deviceProfileId: "dev-class" });
    expect(await keepReader(db, a, reader("dev-class", "Kid"))).toBeNull();
  });
});
