import { describe, expect, it } from "vitest";

import { bareLetters, buildSearch, lineBetween, wordAt } from "@/modules/games/wordsearch";

describe("word search", () => {
  it("shows a word's bare letters", () => {
    expect(bareLetters("كَتَبَ")).toEqual(["ك", "ت", "ب"]);
    expect(bareLetters("ٱلۡأَتۡـقَىٰ")).toEqual(["ا", "ل", "أ", "ت", "ق", "ى"]);
  });

  it("hides every word where its letters can be read", () => {
    const words = [
      { id: "a", letters: bareLetters("كَتَبَ") },
      { id: "b", letters: bareLetters("ذَهَبَ") },
      { id: "c", letters: bareLetters("قَامَ") },
    ];
    for (let n = 0; n < 20; n++) {
      const s = buildSearch(words, 6);
      expect(s.letters).toHaveLength(36);
      expect(s.letters.every(Boolean)).toBe(true);
      for (const w of s.words) {
        const want = words.find((x) => x.id === w.id)!.letters;
        expect(w.cells.map((i) => s.letters[i])).toEqual(want);
        expect(wordAt(s, lineBetween(6, w.cells[0], w.cells.at(-1)!)!)).toBe(w);
        // Picked from the last letter back to the first, it is the same word.
        expect(wordAt(s, lineBetween(6, w.cells.at(-1)!, w.cells[0])!)).toBe(w);
      }
    }
  });

  it("leaves out a word too long for the grid", () => {
    expect(buildSearch([{ id: "x", letters: [..."abcdefg"] }], 6).words).toHaveLength(0);
  });

  it("only joins cells of one row or one column", () => {
    expect(lineBetween(6, 0, 3)).toEqual([0, 1, 2, 3]);
    expect(lineBetween(6, 14, 2)).toEqual([14, 8, 2]);
    expect(lineBetween(6, 0, 7)).toBeNull();
  });
});
