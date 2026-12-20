import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";

vi.mock("server-only", () => ({}));

const svc = await import("@/modules/classroom/service");
const { setSetting, studentSettings } = await import("@/modules/settings/service");
const { CLASSES_KEY, SITE_CLASSES_KEY } = await import("@/modules/settings/shared");
const { keepReader, progressSnapshot } = await import("@/modules/progress/claim");

const solo = { profileId: "00000000-0000-4000-8000-0000000000a1", roleKey: "teacher" };
const withClass = { profileId: "00000000-0000-4000-8000-0000000000a2", roleKey: "teacher" };
const room = "00000000-0000-4000-8000-0000000000c1";

describe("a teacher who works without classes", () => {
  let db: Db;
  let kept: string;
  let pupil: string;
  beforeAll(async () => {
    db = drizzle(new PGlite(), { schema: s }) as unknown as Db;
    await migrate(db as never, { migrationsFolder: "db/migrations" });
    await db.insert(s.roles).values([{ key: "teacher" }]);
    await db.insert(s.profiles).values([
      { id: solo.profileId, displayName: "Solo", roleKey: "teacher" },
      { id: withClass.profileId, displayName: "Class", roleKey: "teacher" },
    ]);
    await db
      .insert(s.classrooms)
      .values({ id: room, ownerTeacherId: withClass.profileId, name: "Room", joinCode: "ROOM01" });
    [{ id: kept }] = await db
      .insert(s.students)
      .values({ displayName: "Kept", keptByProfileId: solo.profileId })
      .returning({ id: s.students.id });
    pupil = (await svc.addStudent(db, { classroomId: room, teacherId: withClass.profileId, displayName: "Pupil" })).id;
  });

  it("starts without classes, unless the teacher already has one", async () => {
    expect(await svc.classesOn(db, solo)).toBe(false);
    expect(await svc.classesOn(db, withClass)).toBe(true);
  });

  it("has one group, the readers kept in their account, with their reports", async () => {
    const [group] = await svc.teacherGroups(db, solo);
    expect(group).toMatchObject({ id: solo.profileId, own: true, students: 1 });
    expect(await svc.ownsClassroom(db, solo, solo.profileId)).toBe(true);
    expect(await svc.isMember(db, solo.profileId, kept)).toBe(true);
    expect(await svc.isMember(db, solo.profileId, pupil)).toBe(false);
    expect((await svc.classroomStudents(db, solo.profileId)).map((x) => x.name)).toEqual(["Kept"]);
    expect(await svc.classroomOverview(db, solo.profileId)).toMatchObject({ classroom: { joinCode: "" } });
  });

  it("adds a new reader to the teacher's account, in no class", async () => {
    await svc.addStudent(db, { classroomId: solo.profileId, teacherId: solo.profileId, own: true, displayName: "New" });
    expect((await svc.classroomStudents(db, solo.profileId)).map((x) => x.name)).toEqual(["Kept", "New"]);
  });

  it("gives the readers the teacher's own settings", async () => {
    await setSetting(db, "teacher", solo.profileId, "display.fontScale", "large");
    const font = (await studentSettings(db, solo.profileId, kept)).find((x) => x.key === "display.fontScale");
    expect(font).toMatchObject({ value: "large", own: false });
  });

  it("follows the teacher's choice, and keeps the classes when they are turned off", async () => {
    expect((await setSetting(db, "teacher", withClass.profileId, CLASSES_KEY, false)).ok).toBe(true);
    expect(await svc.classesOn(db, withClass)).toBe(false);
    expect(await svc.teacherGroups(db, withClass)).toMatchObject([{ id: withClass.profileId, own: true }]);
    expect(await svc.listClassrooms(db, withClass)).toHaveLength(1);
    await setSetting(db, "teacher", withClass.profileId, CLASSES_KEY, true);
    expect(await svc.teacherGroups(db, withClass)).toMatchObject([{ id: room, own: false }]);
  });

  it("keeps a reader added on the dashboard as the same student once read with, not a second one", async () => {
    const added = await svc.addStudent(db, {
      classroomId: solo.profileId,
      teacherId: solo.profileId,
      own: true,
      displayName: "Twin",
    });
    // The device gets the reader as the account holds it (its id is the student's own), then saves it back.
    const device = (await progressSnapshot(db, added.id))!;
    expect(await keepReader(db, solo.profileId, device)).not.toBeNull();
    expect(
      await keepReader(db, solo.profileId, {
        ...device,
        id: crypto.randomUUID(),
        link: { studentId: added.id, pages: [], words: [], at: new Date().toISOString() },
      }),
    ).not.toBeNull();
    const twins = (await svc.classroomStudents(db, solo.profileId)).filter((x) => x.name === "Twin");
    expect(twins).toHaveLength(1);
  });

  it("turns classes off for the whole site, moving class students to their teacher's own list", async () => {
    expect(await svc.classesAllowed(db)).toBe(true);
    expect((await setSetting(db, "platform", null, SITE_CLASSES_KEY, false)).ok).toBe(true);
    await svc.keepClassStudents(db);
    expect(await svc.classesAllowed(db)).toBe(false);
    expect(await svc.classesOn(db, withClass)).toBe(false);
    expect(await svc.teacherGroups(db, withClass)).toMatchObject([{ id: withClass.profileId, own: true, students: 1 }]);
    expect(await svc.isMember(db, withClass.profileId, pupil)).toBe(true);
    // The class and its member stay, for when classes are on again.
    expect(await svc.isMember(db, room, pupil)).toBe(true);
    expect(await svc.classClosed(db, withClass, room)).toBe(true);
    expect(await svc.classClosed(db, withClass, withClass.profileId)).toBe(false);
    await setSetting(db, "platform", null, SITE_CLASSES_KEY, true);
    await svc.releaseClassStudents(db);
    expect(await svc.teacherGroups(db, withClass)).toMatchObject([{ id: room, own: false }]);
    // Back as it was: in the class only, not also in the teacher's own list.
    expect(await svc.isMember(db, withClass.profileId, pupil)).toBe(false);
    expect(await svc.isMember(db, solo.profileId, kept)).toBe(true);
  });
});
