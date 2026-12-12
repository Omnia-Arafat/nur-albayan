import { describe, expect, it } from "vitest";

import { homeworkInput, statusOf } from "@/modules/homework/shared";

describe("homework status", () => {
  it("is done once finished, even after the due day", () => {
    expect(statusOf({ doneAt: "2026-12-20T10:00:00Z", dueOn: "2026-12-12" }, "2026-12-30")).toBe("done");
  });
  it("is waiting up to and on the due day", () => {
    expect(statusOf({ doneAt: null, dueOn: "2026-12-12" }, "2026-12-12")).toBe("waiting");
  });
  it("is late the day after the due day", () => {
    expect(statusOf({ doneAt: null, dueOn: "2026-12-12" }, "2026-12-13")).toBe("late");
  });
  it("needs a name, a page and a day", () => {
    expect(homeworkInput.safeParse({ studentName: " ", bookPage: 3, dueOn: "2026-12-12" }).success).toBe(false);
    expect(homeworkInput.safeParse({ studentName: "x", bookPage: 3, dueOn: "12/12/2026" }).success).toBe(false);
    expect(homeworkInput.safeParse({ studentName: "x", bookPage: 3, dueOn: "2026-12-12" }).success).toBe(true);
  });

  it("takes the page's challenge by default, or one of the word games", () => {
    const base = { studentName: "x", bookPage: 3, dueOn: "2026-12-12" };
    expect(homeworkInput.parse(base).game).toBe("challenge");
    expect(homeworkInput.parse({ ...base, game: "ladder" }).game).toBe("ladder");
    expect(homeworkInput.parse({ ...base, game: "wheel" }).game).toBe("wheel");
    expect(homeworkInput.safeParse({ ...base, game: "xo" }).success).toBe(false);
  });
});
