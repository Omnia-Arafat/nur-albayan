import { describe, expect, it } from "vitest";

import { POSITIONS, breakQuizzes, hasShapes, joined, joining, shapeLetter, shapes, stepAt, stepsOf } from "./shapes";

const questions = () =>
  stepsOf(shapes.letters, shapes.groupSize).flatMap((s) => (s.kind === "quiz" ? s.questions : []));

describe("letter shapes", () => {
  it("is on pages 2 and 6 only", () => {
    expect(hasShapes(2)).toBe(true);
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

  it("spreads the right choice over the three places, the same way every time", () => {
    const places = [0, 0, 0];
    for (const q of questions()) places[q.options.indexOf(q.answer)]++;
    // 84 questions: about 28 in each place.
    for (const n of places) expect(n).toBeGreaterThanOrEqual(18);
    expect(questions().map((q) => q.options)).toEqual(questions().map((q) => q.options));
  });

  it("names a shape by its letter and how it joins", () => {
    expect(["\u0628", "\u0628\u0640", "\u0640\u0628", "\u0640\u0628\u0640"].map(joining)).toEqual([
      "isolated",
      "next",
      "previous",
      "both",
    ]);
    expect(shapeLetter("\u0640\u0628\u0652\u0640")).toBe("\u0628");
    // Every question's choices can be told apart by their spoken names.
    for (const q of questions())
      expect(new Set(q.options.map((o) => `${shapeLetter(o)} ${joining(o)}`)).size).toBe(q.options.length);
  });

  it("keeps each example where its position says", () => {
    for (const l of shapes.letters) {
      expect(l.start.word[0]).toBe("");
      expect(l.end.word[2]).toBe("");
      for (const p of POSITIONS) expect(new Set(l[p].shapes).size).toBe(l[p].shapes.length);
    }
  });

  it("reads the step from the address", () => {
    expect([null, "1", "34", "0", "35", "2.5", "x"].map((at) => stepAt(at, 34))).toEqual([0, 0, 33, 0, 0, 0, 0]);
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
