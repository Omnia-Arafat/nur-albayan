import { PGlite } from "@electric-sql/pglite";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { loadContent, runContentSeed } from "@/db/seed/content";
import { loadSeed } from "@/db/seed/files";
import { runSeed } from "@/db/seed/run";

vi.mock("server-only", () => ({}));

const { recordSession } = await import("@/modules/progress/server");
const { getLesson } = await import("@/modules/content/service");
const { setSetting, settingsAt } = await import("@/modules/settings/service");
const { addStudent, classroomOverview } = await import("@/modules/classroom/service");
const { classSettingsFor } = await import("@/modules/settings/class");
const { allGames, setGameEnabled } = await import("@/modules/games/admin");
const { getCatalog } = await import("@/modules/catalog/service");
const { saveNote, studentNotes } = await import("@/modules/classroom/notes");
const { claimDeviceProgress, progressSnapshot } = await import("@/modules/progress/claim");
const { mergeDrafts, mergeRemote, newProfile, withDraft } = await import("@/modules/progress/local");
const { teachToolsFor } = await import("@/modules/teach/service");
const { ensureAccount } = await import("@/modules/auth/account");
const { checkStudentPin } = await import("@/modules/auth/student-session");

const seed = loadSeed();
let db: Db;
let teacherId: string;
let classroomId: string;
let studentId: string;
let lesson: NonNullable<Awaited<ReturnType<typeof getLesson>>> & { lessonId: string };

beforeAll(async () => {
  db = drizzle(new PGlite(), { schema: s }) as unknown as Db;
  await migrate(db as never, { migrationsFolder: "db/migrations" });
  await runSeed(db as never, seed);
  await runContentSeed(db as never, loadContent());
  teacherId = crypto.randomUUID();
  await db.insert(s.profiles).values({ id: teacherId, displayName: "T", roleKey: "teacher" });
  [{ id: classroomId }] = await db
    .insert(s.classrooms)
    .values({ ownerTeacherId: teacherId, name: "C", joinCode: "TEST01" })
    .returning();
  ({ id: studentId } = await addStudent(db, { classroomId, teacherId, displayName: "S", username: "s1", pin: "1234" }));
  const [row] = await db.select({ id: s.lessons.id }).from(s.lessons).where(eq(s.lessons.bookPage, 41));
  lesson = { ...(await getLesson(db, 41, "ar"))!, lessonId: row.id };
}, 120_000);

const drillable = () => lesson.sections.flatMap((x) => x.items.filter((i) => i.isDrillable));

describe("teacher grading on the server", () => {
  it("stores a session once, with the lesson record and mistake bank", async () => {
    const items = drillable();
    const reads = items.map((i, k) => ({ itemId: i.id, result: k === 0 ? ("wrong" as const) : ("correct" as const) }));
    const input = {
      studentId,
      lessonId: lesson.lessonId,
      reads,
      gradedBy: "teacher" as const,
      graderProfileId: teacherId,
      clientSessionId: "test-session-1",
    };
    const first = await recordSession(db, input);
    expect(first.duplicate).toBe(false);
    expect((await recordSession(db, input)).duplicate).toBe(true);

    const [rec] = await db.select().from(s.lessonRecords).where(eq(s.lessonRecords.studentId, studentId));
    expect(rec.completedCount).toBe(1);
    expect(rec.stars).toBeGreaterThan(0);
    const bank = await db.select().from(s.mistakeBank).where(eq(s.mistakeBank.studentId, studentId));
    expect(bank.map((b) => b.itemId)).toEqual([items[0].id]);
    const att = await db.select().from(s.attempts);
    expect(att).toHaveLength(items.length);
    expect(att.every((a) => a.gradedBy === "teacher" && a.graderProfileId === teacherId)).toBe(true);

    const ov = (await classroomOverview(db, classroomId))!;
    expect(ov.students[0].bankCount).toBe(1);
    expect(ov.hardest[0].itemId).toBe(items[0].id);
  });

  it("scores a card by the kind it was dealt as on the device, and a known kind only", async () => {
    const [item] = drillable();
    const once = async (id: string, cardTypeKey: string) => {
      await recordSession(db, {
        studentId,
        lessonId: lesson.lessonId,
        reads: [{ itemId: item.id, result: "correct", cardTypeKey }],
        gradedBy: "teacher",
        graderProfileId: teacherId,
        clientSessionId: id,
      });
      const [a] = await db
        .select({ points: s.attempts.points })
        .from(s.attempts)
        .innerJoin(s.sessions, eq(s.sessions.id, s.attempts.sessionId))
        .where(eq(s.sessions.clientSessionId, id));
      return a.points;
    };
    const golden = await once("kind-golden", "golden");
    const normal = await once("kind-normal", "normal");
    expect(golden).toBeGreaterThan(normal);
    expect(await once("kind-unknown", "not-a-kind")).toBe(await once("kind-own", item.cardType ?? "normal"));
  });
});

describe("settings", () => {
  it("checks scope, type and limits before saving", async () => {
    expect((await setSetting(db, "classroom", classroomId, "gamification.xpPerLesson", 5)).ok).toBe(false);
    expect((await setSetting(db, "platform", null, "sound.enabled", "yes")).ok).toBe(false);
    expect((await setSetting(db, "classroom", classroomId, "games.breaksEnabled", false)).ok).toBe(true);
    expect((await setSetting(db, "classroom", classroomId, "games.breaksEnabled", true)).ok).toBe(true);
    const rows = await db
      .select()
      .from(s.settings)
      .where(and(eq(s.settings.scopeId, classroomId), eq(s.settings.key, "games.breaksEnabled")));
    expect(rows.map((r) => r.value)).toEqual([true]);
    const at = await settingsAt(db, "classroom", classroomId);
    expect(at.find((x) => x.key === "games.breaksEnabled")).toMatchObject({ value: true, isSet: true });
  });

  it("has a label for every setting and every option", () => {
    for (const l of seed.locales.map((x) => x.code)) {
      const app = seed.uiMessages[l].app;
      const missing = seed.settings.flatMap((d) => [
        ...(app[`setting.${d.key}`] ? [] : [`setting.${d.key}`]),
        ...(app[`setting.group.${d.group}`] ? [] : [`setting.group.${d.group}`]),
        ...(d.options ?? []).filter((o) => !app[`option.${o}`]).map((o) => `option.${o}`),
      ]);
      expect(missing).toEqual([]);
    }
  });
});

describe("class games and class settings", () => {
  it("saves a class's hidden games even before the database holds the new definition", async () => {
    await db.delete(s.settingDefinitions).where(eq(s.settingDefinitions.key, "games.hidden"));
    expect((await settingsAt(db, "classroom", classroomId)).some((x) => x.key === "games.hidden")).toBe(true);
    expect((await setSetting(db, "classroom", classroomId, "games.hidden", "xo")).ok).toBe(false);
    expect((await setSetting(db, "platform", null, "games.hidden", ["xo"])).ok).toBe(false);
    expect(await setSetting(db, "classroom", classroomId, "games.hidden", ["xo", "xo", "memory"])).toEqual({
      ok: true,
      value: ["xo", "memory"],
    });
  });

  it("applies a class's settings to its students and to its teacher, and to no one else", async () => {
    const student = {
      profileId: crypto.randomUUID(),
      studentId,
      displayName: "S",
      roleKey: "student",
      permissions: [],
    };
    const teacher = { profileId: teacherId, displayName: "T", roleKey: "teacher", permissions: ["classrooms.manage"] };
    const stranger = { ...teacher, profileId: crypto.randomUUID() };
    for (const v of [student, teacher])
      expect(await classSettingsFor(db, v)).toMatchObject({
        "games.hidden": ["xo", "memory"],
        "games.breaksEnabled": true,
      });
    expect(await classSettingsFor(db, stranger)).toEqual({});
  });

  it("lets the admin switch a game off for the whole site", async () => {
    expect(await setGameEnabled(db, "no-such-game", false)).toBe(false);
    expect(await setGameEnabled(db, "boxes", false)).toBe(true);
    expect((await allGames(db, "ar")).find((g) => g.key === "boxes")).toMatchObject({ enabled: false });
    expect((await getCatalog(db, "ar")).games.some((g) => g.key === "boxes")).toBe(false);
    await setGameEnabled(db, "boxes", true);
    expect((await getCatalog(db, "ar")).games.some((g) => g.key === "boxes")).toBe(true);
  });
});

describe("teacher notes", () => {
  it("keeps one note per student and page, edits it in place, and removes an empty one", async () => {
    const page = lesson.bookPage;
    expect(await saveNote(db, { studentId, bookPage: 9999, authorId: teacherId, rating: 3, body: "x" })).toBe(false);
    const first = await saveNote(db, { studentId, bookPage: page, authorId: teacherId, rating: 4, body: "Good" });
    expect(first).toMatchObject({ bookPage: page, rating: 4, body: "Good" });
    await saveNote(db, { studentId, bookPage: page, authorId: teacherId, rating: 5, body: "Better" });
    expect(await studentNotes(db, studentId)).toEqual([expect.objectContaining({ rating: 5, body: "Better" })]);
    expect(await saveNote(db, { studentId, bookPage: page, authorId: teacherId, rating: null, body: "  " })).toBeNull();
    expect(await studentNotes(db, studentId)).toEqual([]);
  });
});

describe("uploading device progress to an account", () => {
  it("merges keeping the better values, and is safe to repeat", async () => {
    const accountId = crypto.randomUUID();
    await db.insert(s.profiles).values({ id: accountId, displayName: "A", roleKey: "student" });
    const [badge] = await db.select({ key: s.badges.key }).from(s.badges).limit(1);
    const item = drillable()[0];
    const today = new Date(2026, 9, 13);
    const device = {
      ...newProfile("device-1", "Lina", { kind: "letter", value: "L" }, "color.pill.sky.fill", today),
      records: { "41": { bestScore: 80, latestScore: 80, cumulativeScore: 80, stars: 2, completedCount: 1 } },
      mistakes: {
        [item.id]: {
          itemId: item.id,
          bookPage: 41,
          segments: [],
          missCount: 3,
          correctStreak: 0,
          mastered: false,
          updatedAt: today.toISOString(),
        },
        old: {
          itemId: "old",
          bookPage: 41,
          segments: [],
          missCount: 1,
          correctStreak: 0,
          mastered: false,
          updatedAt: "",
        },
      },
      badges: [badge.key, "not-a-badge"],
      days: ["2026-10-12", "2026-10-13"],
      gamePoints: 40,
    };

    const first = await claimDeviceProgress(db, { profileId: accountId }, device, today);
    expect(first).toMatchObject({ records: 1, words: 1 });
    const worse = {
      ...device,
      records: { "41": { ...device.records["41"], bestScore: 50, stars: 1 } },
      gamePoints: 55,
    };
    const again = await claimDeviceProgress(db, { profileId: accountId }, worse, today);
    expect(again.studentId).toBe(first.studentId);

    const [rec] = await db.select().from(s.lessonRecords).where(eq(s.lessonRecords.studentId, first.studentId));
    expect(rec).toMatchObject({ bestScore: 80, stars: 2 });
    const [student] = await db.select().from(s.students).where(eq(s.students.id, first.studentId));
    expect(student.deviceProfileId).toBe("device-1");
    expect(await db.select().from(s.studentBadges).where(eq(s.studentBadges.studentId, first.studentId))).toHaveLength(
      1,
    );
    const xp = await db.select().from(s.xpLedger).where(eq(s.xpLedger.studentId, first.studentId));
    expect(xp.map((x) => x.amount)).toEqual([55]);
    const [streak] = await db.select().from(s.streaks).where(eq(s.streaks.studentId, first.studentId));
    expect(streak).toMatchObject({ current: 2, lastActiveDay: "2026-10-13" });
  });

  it("keeps a half-read challenge in the account, so it goes on from another device", async () => {
    const accountId = crypto.randomUUID();
    await db.insert(s.profiles).values({ id: accountId, displayName: "B", roleKey: "student" });
    const item = drillable()[0];
    const t0 = new Date(2026, 11, 15, 10);
    const read = {
      itemId: item.id,
      cardTypeKey: "normal",
      segments: [{ text: "x", role: "base" }],
      result: "correct" as const,
      gradedBy: "teacher" as const,
    };
    const draft = {
      deck: [
        { id: item.id, type: "golden" },
        { id: "b", type: "normal" },
      ],
      i: 1,
      reads: [read],
    };
    const phone = withDraft(
      newProfile("phone", "Sara", { kind: "letter", value: "S" }, "color.pill.sky.fill", t0),
      41,
      { ...draft, at: t0.toISOString() },
    );
    const { studentId: sid } = await claimDeviceProgress(db, { profileId: accountId }, phone, t0);
    // Another device (the tablet) brings the account's copy in: the same card, the same grades.
    const remote = (await progressSnapshot(db, sid, t0))!;
    expect(remote.drafts["41"]).toMatchObject({ i: 1, deck: draft.deck, reads: [read] });
    const tablet = mergeRemote(newProfile("tablet", "Sara", { kind: "letter", value: "S" }, "color.blue", t0), remote);
    expect(tablet.drafts["41"].i).toBe(1);

    // Finished on the tablet later: the phone's older copy does not bring it back.
    const t1 = new Date(2026, 11, 15, 11);
    const done = withDraft(tablet, 41, null, t1);
    await claimDeviceProgress(db, { profileId: accountId }, done, t1);
    await claimDeviceProgress(db, { profileId: accountId }, phone, t1);
    expect((await progressSnapshot(db, sid, t1))!.drafts["41"].deck).toEqual([]);
    // Two months on, the finished mark itself is let go.
    expect(mergeDrafts(done.drafts, {}, new Date(2027, 2, 1))).toEqual({});
  });

  it("sends the album, words and pages in a few statements, keeping each word's first day", async () => {
    const accountId = crypto.randomUUID();
    await db.insert(s.profiles).values({ id: accountId, displayName: "C", roleKey: "student" });
    const [one, two] = drillable();
    const t = new Date(2026, 11, 20);
    const base = newProfile("album-device", "Huda", { kind: "letter", value: "H" }, "color.pill.sky.fill", t);
    const miss = {
      itemId: one.id.toUpperCase(),
      bookPage: 41,
      segments: [],
      missCount: 2,
      correctStreak: 0,
      mastered: false,
      updatedAt: "not a date",
    };
    const device = {
      ...base,
      records: {
        "41": { bestScore: 70, latestScore: 70, cumulativeScore: 70, stars: 2, completedCount: 1 },
        "041": { bestScore: 99, latestScore: 99, cumulativeScore: 99, stars: 3, completedCount: 9 },
        "9999": { bestScore: 10, latestScore: 10, cumulativeScore: 10, stars: 1, completedCount: 1 },
      },
      mistakes: { [one.id]: miss },
      album: {
        [one.id]: { page: 41, at: "2026-12-18" },
        [two.id]: { page: 41, at: "2026-12-19" },
        "00000000-0000-4000-8000-000000000000": { page: 41, at: "2026-12-19" },
        "not-an-id": { page: 41, at: "2026-12-19" },
      },
    };
    const first = await claimDeviceProgress(db, { profileId: accountId }, device, t);
    expect(first).toMatchObject({ records: 1, words: 1 });
    // Another device knows a later day for one word and an earlier one for the other: each keeps its first day.
    const later = {
      ...device,
      album: { [one.id]: { page: 41, at: "2026-12-20" }, [two.id]: { page: 41, at: "2026-12-10" } },
    };
    await claimDeviceProgress(db, { profileId: accountId }, later, t);

    const snap = (await progressSnapshot(db, first.studentId, t))!;
    expect(snap.album).toEqual({ [one.id]: { page: 41, at: "2026-12-18" }, [two.id]: { page: 41, at: "2026-12-10" } });
    expect(snap.records["41"]).toMatchObject({ bestScore: 70, stars: 2 });
    expect(Object.keys(snap.records)).toEqual(["41"]);
    expect(snap.mistakes[one.id]).toMatchObject({ itemId: one.id, bookPage: 41, missCount: 2, mastered: false });
    expect(snap.mistakes[one.id].segments.length).toBeGreaterThan(0);
    expect(snap).toMatchObject({ name: "Huda", avatar: { kind: "letter" }, colorTokenKey: "color.blue" });
  });

  it("merges half-read challenges inside the database exactly as mergeDrafts does, and touches no other student", async () => {
    const [mine, theirs] = [crypto.randomUUID(), crypto.randomUUID()];
    await db.insert(s.profiles).values([
      { id: mine, displayName: "D", roleKey: "student" },
      { id: theirs, displayName: "E", roleKey: "student" },
    ]);
    const today = new Date("2026-12-26T12:00:00Z");
    const deck = [{ id: "a", type: "normal" }];
    const d = (at: string, open = true) => ({ deck: open ? deck : [], i: 0, reads: [], at });
    const held = {
      "10": d("2026-12-20T10:00:00.000Z"), // the device has a newer copy: the device's wins
      "11": d("2026-12-24T10:00:00.000Z"), // the device has an older copy: this one stays
      "12": d("2026-12-22T10:00:00.000Z"), // a tie: this one stays
      "13": d("2026-09-01T10:00:00.000Z", false), // finished long ago: let go
      "14": d("2026-12-01T10:00:00.000Z", false), // finished lately: kept, so older copies give way to it
      "15": { deck: "broken", at: "2026-12-01" }, // not a draft: dropped, as cleanDrafts does
      "16": d("2026-12-23T10:00:00.000Z"), // only here: stays
    };
    const device = {
      "10": d("2026-12-25T10:00:00.000Z"),
      "11": d("2026-12-21T10:00:00.000Z"),
      "12": { ...d("2026-12-22T10:00:00.000Z"), i: 1 },
      "17": d("2026-12-26T09:00:00.000Z"), // only on the device: goes in
    };
    const base = newProfile("drafts-device", "D", { kind: "letter", value: "D" }, "color.blue", today);
    const { studentId } = await claimDeviceProgress(db, { profileId: mine }, base, today);
    const { studentId: other } = await claimDeviceProgress(db, { profileId: theirs }, { ...base, id: "x" }, today);
    await db.update(s.students).set({ drafts: held }).where(eq(s.students.id, studentId));
    await db.update(s.students).set({ drafts: held }).where(eq(s.students.id, other));

    await claimDeviceProgress(db, { profileId: mine }, { ...base, drafts: device }, today);
    const [row] = await db.select({ drafts: s.students.drafts }).from(s.students).where(eq(s.students.id, studentId));
    const { "15": _broken, ...clean } = held;
    expect(row.drafts).toEqual(mergeDrafts(clean, device, today));
    expect(Object.keys(row.drafts).sort()).toEqual(["10", "11", "12", "14", "16", "17"]);
    expect(row.drafts["12"]).toMatchObject({ i: 0 });
    const [them] = await db.select({ drafts: s.students.drafts }).from(s.students).where(eq(s.students.id, other));
    expect(them.drafts).toEqual(held);
  });

  it("teaching tools: the site's choice first, then the teacher's own", async () => {
    const teacher = { profileId: teacherId, displayName: "T", roleKey: "teacher", permissions: ["reports.view"] };
    const student = { ...teacher, roleKey: "student", permissions: [] };
    expect(await teachToolsFor(db, teacher)).toMatchObject({ enabled: true, hidden: [], siteEnabled: true });
    expect((await teachToolsFor(db, student)).enabled).toBe(true);
    expect((await teachToolsFor(db, null)).enabled).toBe(true);
    expect((await setSetting(db, "teacher", teacherId, "teach.toolsHidden", ["laser", "nope"])).ok).toBe(false);
    expect((await setSetting(db, "teacher", teacherId, "teach.toolsHidden", ["laser", "laser"])).ok).toBe(true);
    expect((await setSetting(db, "platform", null, "teach.toolsHidden", ["text"])).ok).toBe(true);
    expect(await teachToolsFor(db, teacher)).toMatchObject({ hidden: ["text", "laser"], siteHidden: ["text"] });
    await setSetting(db, "platform", null, "teach.toolsEnabled", false);
    expect(await teachToolsFor(db, teacher)).toMatchObject({ enabled: false, siteEnabled: false });
    expect((await teachToolsFor(db, null)).enabled).toBe(false);
    await setSetting(db, "platform", null, "teach.toolsEnabled", true);
    await setSetting(db, "teacher", teacherId, "teach.toolsEnabled", false);
    expect((await teachToolsFor(db, teacher)).enabled).toBe(false);
  });
});

describe("new accounts", () => {
  it("make an admin only of a confirmed address in ADMIN_EMAILS", async () => {
    vi.stubEnv("ADMIN_EMAILS", "head@school.example");
    const unconfirmed = await ensureAccount(db, { id: crypto.randomUUID(), email: "head@school.example" }, "ar");
    expect(unconfirmed.roleKey).toBe("teacher");
    const confirmed = await ensureAccount(
      db,
      { id: crypto.randomUUID(), email: "Head@School.example", email_confirmed_at: "2026-12-11T00:00:00Z" },
      "ar",
    );
    expect(confirmed.roleKey).toBe("admin");
    const other = await ensureAccount(
      db,
      { id: crypto.randomUUID(), email: "someone@school.example", email_confirmed_at: "2026-12-11T00:00:00Z" },
      "ar",
    );
    expect(other.roleKey).toBe("teacher");
    vi.unstubAllEnvs();
  });
});

describe("student PIN lock", () => {
  it("locks after five misses in the database, for every server, and lets go when the lock runs out", async () => {
    const t0 = Date.UTC(2026, 11, 12, 10);
    const tryPin = (pin: string, at: number) => checkStudentPin(db, { joinCode: "test01", username: "S1", pin }, at);
    for (let k = 1; k <= 4; k++) expect(await tryPin("0000", t0 + k)).toEqual({ ok: false, reason: "wrong" });
    expect(await tryPin("0000", t0 + 5)).toEqual({ ok: false, reason: "locked" });
    // Even the right PIN waits while locked.
    expect(await tryPin("1234", t0 + 6)).toEqual({ ok: false, reason: "locked" });
    const rows = await db.select().from(s.pinMisses);
    expect(rows).toHaveLength(1);
    expect(rows[0].key).not.toContain("s1");
    // Five minutes later the lock is over; the right PIN signs in and clears the row.
    expect(await tryPin("1234", t0 + 5 * 60_000 + 10)).toEqual({ ok: true, studentId });
    expect(await db.select().from(s.pinMisses)).toHaveLength(0);
  });
});
