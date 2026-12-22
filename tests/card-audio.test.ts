import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import {
  CARD_AUDIO_DIR,
  cardAudioProblems,
  manifestText,
  parseManifest,
  scanCardAudio,
} from "@/modules/content/card-audio-files";
import { cardSoundFits, homeworkInput } from "@/modules/homework/shared";
import { actionOf, keysFor, SHORTCUT_GROUPS, type Action } from "@/modules/keyboard/keys";
import { CARD_SOUND_KEY } from "@/modules/settings/shared";

vi.mock("server-only", () => ({}));

const { cardAudioFor } = await import("@/modules/content/card-audio");
const { createHomework, homeworkByToken } = await import("@/modules/homework/service");
const { setSetting, settingsAt } = await import("@/modules/settings/service");
const { classSettingsFor } = await import("@/modules/settings/class");

const folder = () => mkdtempSync(join(tmpdir(), "nb-card-audio-"));
const mp3 = (dir: string, name: string, bytes = "x") => writeFileSync(join(dir, name), bytes);

/** The ids of the cards a challenge deals (not rule definitions nor display-only items, which no button plays). */
const knownIds = () => {
  const dir = "seed/content/pages";
  const ids = new Set<string>();
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    const page = JSON.parse(readFileSync(join(dir, f), "utf8")) as {
      sections: { kind: string; items: { isDrillable?: boolean; card?: { id?: string } | null }[] }[];
    };
    for (const sec of page.sections)
      if (sec.kind !== "rule_definition")
        for (const it of sec.items) if (it.card?.id && it.isDrillable !== false) ids.add(it.card.id);
  }
  return ids;
};

describe("the list of recorded cards", () => {
  it("reads id and hash pairs, and leaves out anything else", () => {
    expect([...parseManifest("p010-r01-i1:3fa9c1d2,p011-r02-i12:00ab12cd")]).toEqual([
      ["p010-r01-i1", "3fa9c1d2"],
      ["p011-r02-i12", "00ab12cd"],
    ]);
    expect(parseManifest(undefined).size).toBe(0);
    expect(parseManifest("").size).toBe(0);
    expect(parseManifest("junk,P010-r01-i1:abc,p010-r01-i1:,p010-r01-i1:XYZ,p010-r01-i2").size).toBe(0);
  });

  it("is what the build writes: sorted by name, and a new recording is a new hash", () => {
    const dir = folder();
    mp3(dir, "p010-r01-i2.mp3", "two");
    mp3(dir, "p010-r01-i1.mp3", "one");
    mp3(dir, ".gitkeep", "");
    const first = scanCardAudio(dir);
    expect(first.stray).toEqual([]);
    expect(first.recorded.map(([id]) => id)).toEqual(["p010-r01-i1", "p010-r01-i2"]);
    expect(parseManifest(manifestText(first.recorded)).size).toBe(2);
    mp3(dir, "p010-r01-i1.mp3", "one again");
    const hash = (r: ReturnType<typeof scanCardAudio>) => Object.fromEntries(r.recorded);
    expect(hash(scanCardAudio(dir))["p010-r01-i1"]).not.toBe(hash(first)["p010-r01-i1"]);
    expect(hash(scanCardAudio(dir))["p010-r01-i2"]).toBe(hash(first)["p010-r01-i2"]);
  });

  it("is empty when the folder is missing or holds only its placeholder", () => {
    const dir = folder();
    expect(scanCardAudio(join(dir, "none")).recorded).toEqual([]);
    mp3(dir, ".gitkeep", "");
    expect(scanCardAudio(dir)).toEqual({ recorded: [], stray: [] });
  });
});

describe("the page's map of recorded cards", () => {
  const item = (id: string, card: string | null, isDrillable = true) => ({
    id,
    isDrillable,
    card: card ? { id: card } : null,
  });
  const lesson = {
    sections: [
      { kind: "rule_definition", items: [item("rule", "p010-r01-i1")] },
      {
        kind: "word_rows",
        items: [
          item("a", "p010-r01-i1"),
          item("b", "p010-r01-i2"),
          item("c", "p010-r01-i3", false),
          item("d", null),
          item("e", "p010-r02-i1"),
        ],
      },
    ],
  } as never;
  const recorded = parseManifest("p010-r01-i1:aaaa1111,p010-r01-i3:cccc3333,p010-r02-i1:eeee5555");

  it("holds the item's address for each drillable card that has a file, with the file's hash", () => {
    expect(cardAudioFor(lesson, recorded)).toEqual({
      a: "/card-audio/p010-r01-i1.mp3?v=aaaa1111",
      e: "/card-audio/p010-r02-i1.mp3?v=eeee5555",
    });
  });

  it("is empty with no recordings, so a page shows no button", () => {
    expect(cardAudioFor(lesson, parseManifest(""))).toEqual({});
  });
});

describe("the check of the files' names", () => {
  const ids = new Set(["p010-r01-i1", "p010-r01-i2"]);

  it("passes for good names", () => {
    const dir = folder();
    mp3(dir, "p010-r01-i1.mp3");
    mp3(dir, ".gitkeep", "");
    expect(cardAudioProblems(dir, ids)).toEqual([]);
  });

  it("names each wrong file: another extension, capital letters, no card with the id, a stray file", () => {
    const dir = folder();
    mkdirSync(join(dir, "old"));
    mkdirSync(join(dir, "p010-r01-i1.mp3"));
    for (const name of ["p010-r01-i1.wav", "P010-R01-I2.mp3", "p010-r01-i2.MP3", "p099-r01-i1.mp3", "notes.txt"])
      mp3(dir, name);
    mp3(dir, "p010-r01-i2.mp3");
    const out = cardAudioProblems(dir, ids).join("\n");
    for (const name of [
      "p010-r01-i1.wav",
      "P010-R01-I2.mp3",
      "p010-r01-i2.MP3",
      "p099-r01-i1.mp3",
      "p010-r01-i1.mp3",
      "notes.txt",
      "old",
    ])
      expect(out).toContain(name);
    expect(out).not.toContain("p010-r01-i2.mp3:");
  });

  it("holds for the real folder: only recordings of cards the book has (and its placeholder)", () => {
    expect(cardAudioProblems(CARD_AUDIO_DIR, knownIds())).toEqual([]);
  });
});

describe("homework with card sound", () => {
  const base = { studentName: "x", bookPage: 10, dueOn: "2026-12-30" };

  it("is off unless the teacher turns it on", () => {
    expect(homeworkInput.parse(base).cardSound).toBe(false);
    expect(homeworkInput.parse({ ...base, cardSound: true }).cardSound).toBe(true);
  });

  it("goes with the plain challenge and with recording card by card, never a word game or the whole page", () => {
    expect(homeworkInput.safeParse({ ...base, cardSound: true, audioMode: "cards" }).success).toBe(true);
    expect(homeworkInput.safeParse({ ...base, cardSound: true, audioMode: "page" }).success).toBe(false);
    expect(homeworkInput.safeParse({ ...base, cardSound: true, game: "ladder" }).success).toBe(false);
    expect(homeworkInput.safeParse({ ...base, cardSound: "yes" }).success).toBe(false);
    expect(cardSoundFits("challenge", "none")).toBe(true);
    expect(cardSoundFits("challenge", "page")).toBe(false);
    expect(cardSoundFits("wheel", "none")).toBe(false);
  });

  it("is kept on the homework, and is off for one made without it", async () => {
    const db = drizzle(new PGlite(), { schema: s }) as unknown as Db;
    await migrate(db as never, { migrationsFolder: "db/migrations" });
    await db.insert(s.roles).values([{ key: "teacher" }]);
    const teacher = crypto.randomUUID();
    await db.insert(s.profiles).values({ id: teacher, displayName: "T", roleKey: "teacher" });
    const on = await createHomework(db, teacher, homeworkInput.parse({ ...base, cardSound: true }));
    const off = await createHomework(db, teacher, homeworkInput.parse(base));
    expect(on.cardSound).toBe(true);
    expect(off.cardSound).toBe(false);
    expect((await homeworkByToken(db, on.token))?.cardSound).toBe(true);
    expect((await homeworkByToken(db, off.token))?.cardSound).toBe(false);
    const [row] = await db.select().from(s.homework).where(eq(s.homework.token, on.token));
    expect(row.cardSound).toBe(true);
  }, 60_000);
});

describe("who can have the card sound outside homework", () => {
  const teacher = { profileId: crypto.randomUUID(), roleKey: "teacher" };
  const loner = crypto.randomUUID();
  const room = crypto.randomUUID();
  let db: Db;
  let pupil: string;
  let kept: string;
  const viewer = (over: object) => ({
    profileId: crypto.randomUUID(),
    displayName: "V",
    roleKey: "student",
    permissions: [],
    ...over,
  });

  beforeAll(async () => {
    db = drizzle(new PGlite(), { schema: s }) as unknown as Db;
    await migrate(db as never, { migrationsFolder: "db/migrations" });
    await db.insert(s.roles).values([{ key: "teacher" }, { key: "student" }]);
    await db.insert(s.profiles).values([
      { id: teacher.profileId, displayName: "T", roleKey: "teacher" },
      { id: loner, displayName: "L", roleKey: "student" },
    ]);
    await db
      .insert(s.classrooms)
      .values({ id: room, ownerTeacherId: teacher.profileId, name: "R", joinCode: "ROOM02" });
    [{ id: pupil }] = await db.insert(s.students).values({ displayName: "P" }).returning({ id: s.students.id });
    await db.insert(s.classroomMembers).values({ classroomId: room, studentId: pupil });
    [{ id: kept }] = await db
      .insert(s.students)
      .values({ displayName: "K", keptByProfileId: teacher.profileId })
      .returning({ id: s.students.id });
  }, 60_000);

  it("is a teacher's own setting, off by default, that works without a seeded database", async () => {
    const def = (await settingsAt(db, "teacher", teacher.profileId)).find((d) => d.key === CARD_SOUND_KEY);
    expect(def).toMatchObject({ type: "boolean", group: "lesson", value: false, allowedScopes: ["teacher"] });
  });

  it("can be set by no scope but a teacher's, so no guest or device can have it on", async () => {
    for (const scope of ["platform", "classroom", "student", "device"] as const)
      expect(
        (await setSetting(db, scope, scope === "platform" ? null : crypto.randomUUID(), CARD_SOUND_KEY, true)).ok,
      ).toBe(false);
    expect((await setSetting(db, "teacher", teacher.profileId, CARD_SOUND_KEY, "yes")).ok).toBe(false);
  });

  it("reaches a class's student, and the teacher's own device, only once the teacher turns it on", async () => {
    const student = viewer({ profileId: "", studentId: pupil });
    const teaching = viewer({
      profileId: teacher.profileId,
      roleKey: "teacher",
      permissions: ["classrooms.manage", "reports.view"],
    });
    expect((await classSettingsFor(db, student))[CARD_SOUND_KEY]).toBeUndefined();
    expect((await setSetting(db, "teacher", teacher.profileId, CARD_SOUND_KEY, true)).ok).toBe(true);
    expect((await classSettingsFor(db, student))[CARD_SOUND_KEY]).toBe(true);
    expect((await classSettingsFor(db, teaching))[CARD_SOUND_KEY]).toBe(true);
  });

  it("never reaches a reader with no teacher, nor a guest (no one to ask)", async () => {
    expect(await classSettingsFor(db, viewer({ profileId: loner }))).toEqual({});
    expect(await classSettingsFor(db, viewer({ profileId: crypto.randomUUID() }))).toEqual({});
  });

  it("still reaches a student kept in the teacher's account while the site's classes are off", async () => {
    expect((await setSetting(db, "platform", null, "site.classes", false)).ok).toBe(true);
    expect((await classSettingsFor(db, viewer({ profileId: "", studentId: kept })))[CARD_SOUND_KEY]).toBe(true);
    // A class student has no class to follow while classes are off, so nothing reaches them from it.
    expect((await classSettingsFor(db, viewer({ profileId: "", studentId: pupil })))[CARD_SOUND_KEY]).toBeUndefined();
    await setSetting(db, "teacher", teacher.profileId, CARD_SOUND_KEY, false);
    expect((await classSettingsFor(db, viewer({ profileId: "", studentId: kept })))[CARD_SOUND_KEY]).toBe(false);
  });
});

describe("the Listen key", () => {
  const press = (key: string, code?: string) => ({ key, code, ctrlKey: false, metaKey: false, altKey: false });

  it("is Q, by letter or by the key's place (an Arabic keyboard)", () => {
    expect(actionOf(press("q"), "rtl", ["cards.listen"])).toBe("cards.listen");
    expect(actionOf(press("Q"), "ltr", ["cards.listen"])).toBe("cards.listen");
    expect(actionOf(press("\u0636", "KeyQ"), "rtl", ["cards.listen"])).toBe("cards.listen");
    expect(actionOf({ ...press("q"), ctrlKey: true }, "rtl", ["cards.listen"])).toBeNull();
  });

  it("is shown in the shortcuts help and shares no key with another action", () => {
    expect(SHORTCUT_GROUPS.flatMap((g) => g.rows.flatMap((r) => r.actions))).toContain("cards.listen");
    const others = (
      [
        "book.first",
        "book.goto",
        "cards.right",
        "cards.again",
        "cards.back",
        "praise",
        "fullscreen",
        "help",
      ] as Action[]
    ).flatMap((a) => keysFor(a, "rtl"));
    for (const k of keysFor("cards.listen", "rtl")) expect(others).not.toContain(k);
  });
});
