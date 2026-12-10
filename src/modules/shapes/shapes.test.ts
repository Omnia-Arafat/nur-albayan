import { describe, expect, it } from "vitest";

import { breakQuizzes, hasShapes, joined, shapes, stepsOf } from "./shapes";

describe("letter shapes", () => {
  it("is on page 6 only", () => {
    expect(hasShapes(6)).toBe(true);
    expect(hasShapes(7)).toBe(false);
  });

  it("puts a quiz after every five letters", () => {
    const steps = stepsOf(shapes.letters, shapes.groupSize);
    const quizzes = steps.filter((s) => s.kind === "quiz");
    expect(shapes.letters).toHaveLength(28);
    expect(quizzes).toHaveLength(6);
    expect(steps).toHaveLength(34);
    expect(steps[5]).toMatchObject({ kind: "quiz", group: 0, from: shapes.letters[0].letter });
    expect(quizzes.map((q) => (q.kind === "quiz" ? q.questions.length : 0))).toEqual([15, 15, 15, 15, 15, 9]);
  });

  it("always offers the right shape among the choices", () => {
    for (const s of stepsOf(shapes.letters, shapes.groupSize))
      if (s.kind === "quiz") for (const q of s.questions) expect(q.options).toContain(q.answer);
  });

  it("places breaks a third, two thirds and all the way through", () => {
    expect([...breakQuizzes(6, [1 / 3, 2 / 3, 1])]).toEqual([1, 3, 5]);
    expect([...breakQuizzes(6, [])]).toEqual([]);
  });

  it("draws one joining stroke between the parts of a word", () => {
    expect(joined(["\u0641\u0640", "\u0640\u0623", "\u0631"]).join("")).toBe("\u0641\u0640\u0623\u0631");
    expect(joined(["", "\u0623", "\u0631"]).join("")).toBe("\u0623\u0631");
  });
});
