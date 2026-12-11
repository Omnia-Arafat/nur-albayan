import { describe, expect, it } from "vitest";

import { count, pluralKey } from "./plural";

const ar = new Intl.PluralRules("ar");
const en = new Intl.PluralRules("en");
const forms = new Set(["w.one", "w.two", "w.few", "w.many"]);
const has = (k: string) => forms.has(k);

describe("count", () => {
  it("reads numbers and locale digits", () => {
    expect(count(15)).toBe(15);
    expect(count("١٥")).toBe(15);
    expect(count("۱۵")).toBe(15);
    expect(count("1,000")).toBe(1000);
    expect(count("abc")).toBeNaN();
    expect(count(undefined)).toBeNaN();
  });
});

describe("pluralKey", () => {
  it("picks the Arabic forms", () => {
    expect(pluralKey("w", 1, ar, has)).toBe("w.one");
    expect(pluralKey("w", 2, ar, has)).toBe("w.two");
    expect(pluralKey("w", 3, ar, has)).toBe("w.few");
    expect(pluralKey("w", 10, ar, has)).toBe("w.few");
    expect(pluralKey("w", 11, ar, has)).toBe("w.many");
    expect(pluralKey("w", "٩٩", ar, has)).toBe("w.many");
    expect(pluralKey("w", 100, ar, has)).toBe("w.many");
    expect(pluralKey("w", 103, ar, has)).toBe("w.few");
  });
  it("falls back to the plain key", () => {
    expect(pluralKey("x", 5, ar, has)).toBe("x");
    expect(pluralKey("w", 0, ar, () => false)).toBe("w");
    expect(pluralKey("w", "page", ar, has)).toBe("w");
  });
  it("keeps English one/two and plain plural", () => {
    expect(pluralKey("w", 1, en, has)).toBe("w.one");
    expect(pluralKey("w", 2, en, has)).toBe("w.two");
    expect(pluralKey("w", 5, en, (k) => k === "w.one")).toBe("w");
  });
});

describe("pluralKey in English", () => {
  it("never borrows key.many for a plain plural", () => {
    expect(pluralKey("w", 100, en, has)).toBe("w");
  });
});
