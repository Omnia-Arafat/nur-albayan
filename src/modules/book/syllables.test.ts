import { describe, expect, it } from "vitest";

import { spellable, syllables, textOf } from "./syllables";

const split = (w: string) => syllables([{ text: w, role: "x" }]).map(textOf);

describe("syllables", () => {
  it("opens a syllable on each short vowel", () => {
    expect(split("كَتَبَ")).toEqual(["كَ", "تَ", "بَ"]);
  });
  it("closes a syllable with sukun and with a long vowel", () => {
    expect(split("كَتَبْتُ")).toEqual(["كَ", "تَبْ", "تُ"]);
    expect(split("قَالُوا")).toEqual(["قَا", "لُوا"]);
    expect(split("نُورٌ")).toEqual(["نُو", "رٌ"]);
  });
  it("splits at spaces and keeps the book's colour roles", () => {
    expect(split("رَكَعَ وَسَجَدَ")).toEqual(["رَ", "كَ", "عَ", "وَ", "سَ", "جَ", "دَ"]);
    const s = syllables([
      { text: "مِ", role: "a" },
      { text: "نْ", role: "b" },
    ]);
    expect(s).toEqual([
      [
        { text: "مِ", role: "a" },
        { text: "نْ", role: "b" },
      ],
    ]);
  });
  it("keeps a shadda letter with its vowel as one syllable start", () => {
    expect(split("رَبِّ")).toEqual(["رَ", "بِّ"]);
  });
  it("keeps the article's silent letters with what comes before", () => {
    expect(split("ٱلرَّحْمَٰنِ")).toEqual(["ٱل", "رَّحْ", "مَٰ", "نِ"]);
  });
  it("leaves punctuation out, and spells only short words written with their vowels", () => {
    expect(split("شَا - شِى")).toEqual(["شَا", "شِى"]);
    expect(split("مَلَّكَ ← مُلِّكَ")).toEqual(["مَ", "لَّ", "كَ", "مُ", "لِّ", "كَ"]);
    expect(spellable([{ text: "كَتَبَ", role: "x" }])).toBe(true);
    expect(spellable([{ text: "عَ", role: "x" }])).toBe(false);
    // Two letters side by side to compare (page 7) are not a word.
    expect(
      spellable([
        { text: "بَـ", role: "secondary" },
        { text: " - ", role: "separator" },
        { text: "ـنَ", role: "target" },
      ]),
    ).toBe(false);
    // Nor are forms set in a row with dashes (page 39).
    expect(spellable([{ text: "بَ - بِ - بُ", role: "x" }])).toBe(false);
    // Nor a pair to compare, a worked-out shadda, a strip of a letter's forms, or lone letters.
    expect(spellable([{ text: "قَمَ ← قَامَ", role: "x" }])).toBe(false);
    expect(spellable([{ text: "بَدْدَ = بَدَّ", role: "x" }])).toBe(false);
    expect(
      spellable([
        { text: "بَـ", role: "base", cellBreakAfter: true },
        { text: "ـبَـ", role: "base", cellBreakAfter: true },
        { text: "ـبَ", role: "base", cellBreakAfter: true },
        { text: "بَـ", role: "target" },
        { text: "يت", role: "base" },
      ]),
    ).toBe(false);
    expect(spellable([{ text: "زَ زِ زُ", role: "x" }])).toBe(false);
    // A word cut into its letters (page 8) is still spelled.
    expect(
      spellable([
        { text: "أَ", role: "x", cellBreakAfter: true },
        { text: "مَ", role: "x", cellBreakAfter: true },
        { text: "رَ", role: "x" },
      ]),
    ).toBe(true);
    expect(spellable([{ text: "تكتب الهمزة على السطر", role: "x" }])).toBe(false);
    expect(spellable([{ text: "قَالَ رَسُولُ اللَّهِ صَلَّىٰ اللَّهُ عَلَيْهِ وَسَلَّمَ", role: "x" }])).toBe(false);
  });
});
