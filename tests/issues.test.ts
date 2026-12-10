import { describe, expect, it } from "vitest";

import { issueInput } from "@/modules/issues/shared";

const base = { pageUrl: "/ar/cards/24", context: { bookPage: "24" } };

describe("problem report form", () => {
  it("takes a kind alone, but needs words with 'other'", () => {
    expect(issueInput.safeParse({ ...base, kind: "sound" }).success).toBe(true);
    expect(issueInput.safeParse({ ...base, kind: "other" }).success).toBe(false);
    expect(issueInput.safeParse({ ...base, kind: "other", description: "  " }).success).toBe(false);
    expect(issueInput.safeParse({ ...base, kind: "other", description: "the button is hidden" }).success).toBe(true);
  });

  it("refuses unknown kinds, nested context and non-JPEG pictures", () => {
    expect(issueInput.safeParse({ ...base, kind: "spam" }).success).toBe(false);
    expect(issueInput.safeParse({ ...base, kind: "text", context: { a: { b: 1 } } }).success).toBe(false);
    expect(issueInput.safeParse({ ...base, kind: "text", image: "data:image/png;base64,AAAA" }).success).toBe(false);
    expect(issueInput.safeParse({ ...base, kind: "text", image: "data:image/jpeg;base64,/9j/AA==" }).success).toBe(true);
  });
});
