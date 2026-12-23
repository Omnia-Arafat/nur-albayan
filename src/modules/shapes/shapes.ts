import { z } from "zod";

import { seededShuffle } from "@/lib/random";

import seed from "../../../seed/letter-shapes.json";

/**
 * Letter shapes (seed/letter-shapes.json, from the original site's page 6): each letter at the start, middle
 * and end of a word, with an example word, then a quiz on the shapes after every group of letters.
 */
const position = z.object({
  shapes: z.array(z.string()).min(1),
  /** The example word as [before, the letter's shape, after]. */
  word: z.tuple([z.string(), z.string(), z.string()]),
  /** The word as the quiz shows it, around the missing shape. */
  blank: z.tuple([z.string(), z.string()]),
  options: z.array(z.string()).min(2),
});
const letter = z.object({ letter: z.string(), start: position, middle: position, end: position });
const file = z.object({
  pages: z.array(z.number().int()),
  groupSize: z.number().int().min(1),
  letters: z.array(letter),
});

export type ShapeLetter = z.infer<typeof letter>;
export const POSITIONS = ["start", "middle", "end"] as const;
export type Position = (typeof POSITIONS)[number];

export const shapes = file.parse(seed);

/** True when a book page has the letter-shapes activity. */
export const hasShapes = (page: number) => shapes.pages.includes(page);

export type Question = {
  id: string;
  letter: string;
  position: Position;
  word: [string, string, string];
  blank: [string, string];
  options: string[];
  answer: string;
};

export type Step =
  | { kind: "letter"; index: number; letter: ShapeLetter }
  | { kind: "quiz"; group: number; from: string; to: string; questions: Question[] };

/** The activity in order: each letter, and a quiz on a group of letters once the group has been shown. */
export function stepsOf(letters: ShapeLetter[], groupSize: number): Step[] {
  const steps: Step[] = [];
  for (let g = 0; g * groupSize < letters.length; g++) {
    const group = letters.slice(g * groupSize, (g + 1) * groupSize);
    group.forEach((l, k) => steps.push({ kind: "letter", index: g * groupSize + k, letter: l }));
    steps.push({
      kind: "quiz",
      group: g,
      from: group[0].letter,
      to: group[group.length - 1].letter,
      questions: group.flatMap((l) =>
        POSITIONS.map((p) => ({
          id: `shape:${l.letter}:${p}`,
          letter: l.letter,
          position: p,
          word: l[p].word,
          blank: l[p].blank,
          // The seed lists the right choice in the same place every time (start first, middle second, end third).
          options: seededShuffle(l[p].options, seedOf(`shape:${l.letter}:${p}`)),
          // The example word carries its vowel marks; the choices are bare shapes, so the answer is the bare shape.
          answer: bareShape(l[p].word[1]),
        })),
      ),
    });
  }
  return steps;
}

/** A number made from a question's id, so the server and the browser deal its choices in the same order. */
const seedOf = (id: string) => [...id].reduce((n, c) => Math.imul(n ^ c.codePointAt(0)!, 16777619) >>> 0, 2166136261);

/** The step an address asks for (`?at=`, counted from 1), as an index; anything else is the first step. */
export function stepAt(at: string | null | undefined, steps: number) {
  const n = /^\d+$/.test(at ?? "") ? Number(at) : 1;
  return n >= 1 && n <= steps ? n - 1 : 0;
}

/** The quizzes after which a break is offered, from the break positions (shares of the way through). */
export function breakQuizzes(quizzes: number, positions: number[]) {
  return new Set(positions.map((p) => Math.round(p * quizzes) - 1).filter((g) => g >= 0 && g < quizzes));
}

const TATWEEL = "\u0640";
/** A shape without its vowel marks (fathatan to sukun). */
export const bareShape = (shape: string) => shape.replace(/[\u064B-\u0652]/g, "");
/** How a shape joins its neighbours, read from the joining strokes drawn on each of its sides. */
export function joining(shape: string): "isolated" | "next" | "previous" | "both" {
  const bare = bareShape(shape);
  const previous = bare.startsWith(TATWEEL);
  const next = bare.endsWith(TATWEEL);
  return previous && next ? "both" : previous ? "previous" : next ? "next" : "isolated";
}
/** A shape's letter alone, without marks or joining strokes: what a screen reader can say. */
export const shapeLetter = (shape: string) => bareShape(shape).replaceAll(TATWEEL, "");

/** The example word's three parts as drawn together: one joining stroke where both sides bring one. */
export function joined([before, shape, after]: [string, string, string]): [string, string, string] {
  const b = before.endsWith(TATWEEL) && shape.startsWith(TATWEEL) ? before.slice(0, -1) : before;
  const a = shape.endsWith(TATWEEL) && after.startsWith(TATWEEL) ? after.slice(1) : after;
  return [b, shape, a];
}
