import { describe, expect, it } from "vitest";

import { splitStrip } from "./service";

const seg = (text: string, cellBreakAfter = false, role = "base") => ({ text, role, cellBreakAfter });

describe("splitStrip", () => {
  const item = [seg("غَـ", true), seg("ـغَـ", true), seg("ـغَ", true), seg("غَـ", false, "target"), seg("سالة")];

  it("keeps the letter's forms as the strip and the word alone to read", () => {
    const { strip, segments } = splitStrip(item, true);
    expect(strip.map((s) => s.text)).toEqual(["غَـ", "ـغَـ", "ـغَ"]);
    expect(segments.map((s) => s.text).join("")).toBe("غَـسالة");
  });

  it("leaves items of sections without a strip whole", () => {
    expect(splitStrip(item, false)).toEqual({ strip: [], segments: item });
  });
});
