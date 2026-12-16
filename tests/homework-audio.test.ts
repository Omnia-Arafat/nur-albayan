import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { challengeItems } from "@/modules/homework/cards";
import { CARD_MAX_BYTES, homeworkInput, statusOf } from "@/modules/homework/shared";

vi.mock("server-only", () => ({}));

// The store in memory: a path and its size, as if the browser had sent the file.
const files = new Map<string, number>();
vi.mock("@/modules/homework/audio-store", () => ({
  audioEnabled: () => true,
  audioPath: (h: string, r: string) => `${h}/${r}.webm`,
  audioSize: async (p: string) => files.get(p) ?? null,
  removeAudio: async (paths: string[]) => {
    paths.forEach((p) => files.delete(p));
    return true;
  },
}));

const { createHomework } = await import("@/modules/homework/service");
const audio = await import("@/modules/homework/audio");

describe("recorded homework rules", () => {
  it("is waiting to be heard once sent, and done only when accepted", () => {
    const base = { doneAt: "2026-12-10T10:00:00Z", dueOn: "2026-12-12", audioMode: "cards" as const };
    expect(statusOf({ ...base, submittedAt: "2026-12-10T10:00:00Z", review: null }, "2026-12-11")).toBe("review");
    expect(statusOf({ ...base, submittedAt: null, review: "redo" }, "2026-12-13")).toBe("late");
    expect(statusOf({ ...base, submittedAt: "2026-12-10T10:00:00Z", review: "accepted" }, "2026-12-30")).toBe("done");
  });
  it("records only on the page's challenge", () => {
    const base = { studentName: "x", bookPage: 3, dueOn: "2026-12-12" };
    expect(homeworkInput.parse(base).audioMode).toBe("none");
    expect(homeworkInput.safeParse({ ...base, audioMode: "cards" }).success).toBe(true);
    expect(homeworkInput.safeParse({ ...base, audioMode: "page", game: "ladder" }).success).toBe(false);
    expect(homeworkInput.safeParse({ ...base, audioMode: "song" }).success).toBe(false);
  });
  it("reads the challenge's cards in the page's order, without the rule definitions", () => {
    const it = (id: string, isDrillable = true) => ({ id, isDrillable });
    const lesson = {
      sections: [
        { kind: "rule_definition", items: [it("r")] },
        { kind: "examples", items: [it("a"), it("b", false), it("c")] },
      ],
    } as never;
    expect(challengeItems(lesson)).toEqual(["a", "c"]);
  });
});

describe("recording, sending and review", () => {
  let db: Db;
  const teacher = "00000000-0000-4000-8000-000000000001";

  beforeAll(async () => {
    db = drizzle(new PGlite(), { schema: s }) as unknown as Db;
    await migrate(db as never, { migrationsFolder: "db/migrations" });
    await db.insert(s.roles).values([{ key: "teacher" }]);
    await db.insert(s.profiles).values([{ id: teacher, displayName: "T", roleKey: "teacher" }]);
  }, 60_000);

  const row = async (token: string) => (await audio.homeworkRow(db, token))!;
  /** One card recorded, sent and marked, as the browser does it. */
  const record = async (token: string, itemId: string | null, mark?: "correct" | "wrong", bytes = 1000) => {
    const made = await audio.startRecording(db, await row(token), { itemId, mime: "audio/webm;codecs=opus", bytes });
    if ("error" in made) return made.error;
    files.set(made.path, bytes);
    const ok = await audio.confirmRecording(db, await row(token), made.id, 2000);
    if ("error" in ok) return ok.error;
    if (mark) await audio.markRecording(db, await row(token), made.id, mark);
    return made.id;
  };

  it("sends the cards once each is recorded and marked; a redo opens only the chosen cards", async () => {
    const h = await createHomework(db, teacher, {
      studentName: "S",
      bookPage: 3,
      dueOn: "2026-12-30",
      game: "challenge",
      audioMode: "cards",
    });
    const cards = ["a", "b"];
    expect(await record(h.token, null)).toBe("closed");
    expect(await record(h.token, "a", "correct", CARD_MAX_BYTES + 1)).toBe("size");
    await record(h.token, "a", "correct");
    expect(await audio.submitHomework(db, await row(h.token), cards)).toEqual({ error: "incomplete" });
    await record(h.token, "b");
    // Recorded but not marked: still not ready.
    expect(await audio.submitHomework(db, await row(h.token), cards)).toEqual({ error: "incomplete" });
    const bId = await record(h.token, "b", "wrong");
    expect(await audio.submitHomework(db, await row(h.token), cards)).toEqual({ ok: true });
    // Once sent, nothing more is recorded.
    expect(await record(h.token, "a", "correct")).toBe("closed");

    await audio.reviewHomework(db, await row(h.token), { review: "redo", note: "b again", redoItems: ["b"] });
    let state = await audio.audioState(db, await row(h.token));
    expect(state.submittedAt).toBeNull();
    expect(state.teacherNote).toBe("b again");
    expect([...audio.redoItems(state)]).toEqual(["b"]);
    expect(state.latest.find((r) => r.id === bId)?.redo).toBe(true);
    expect(await record(h.token, "a", "correct")).toBe("closed");
    // The old marked recording of b does not count: b must be read again.
    expect(await audio.submitHomework(db, await row(h.token), cards)).toEqual({ error: "incomplete" });
    await new Promise((r) => setTimeout(r, 5));
    await record(h.token, "b", "correct");
    expect(await audio.submitHomework(db, await row(h.token), cards)).toEqual({ ok: true });

    await audio.reviewHomework(db, await row(h.token), { review: "accepted", note: "", redoItems: [] });
    state = await audio.audioState(db, await row(h.token));
    expect(state.review).toBe("accepted");
    expect(audio.redoItems(state).size).toBe(0);
    // The earlier recording of b is kept until the homework's days end.
    expect(state.earlier.some((r) => r.itemId === "b")).toBe(true);
  });

  it("ends the link and deletes the files after the days, keeping the marks", async () => {
    const h = await createHomework(db, teacher, {
      studentName: "P",
      bookPage: 3,
      dueOn: "2026-12-30",
      game: "challenge",
      audioMode: "page",
    });
    expect(await record(h.token, "a")).toBe("closed");
    await record(h.token, null);
    const before = await row(h.token);
    expect(audio.expired(before)).toBe(false);
    const later = new Date(before.createdAt.getTime() + 16 * 86_400_000);
    expect(audio.expired(before, later)).toBe(true);

    const n = await audio.purgeAudio(db, later);
    expect(n).toBeGreaterThan(0);
    const rows = await db.select().from(s.homeworkRecordings).where(eq(s.homeworkRecordings.homeworkId, before.id));
    expect(rows.length).toBe(1);
    expect(rows[0].deletedAt).not.toBeNull();
    expect(files.has(rows[0].path)).toBe(false);
    expect((await audio.audioState(db, before)).latest[0].gone).toBe(true);
  });
});
