import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { inline, parse, plain, type List, type Paragraph } from "./markdown";

describe("guide markdown", () => {
  it("reads bold, italic and code runs", () => {
    expect(inline("a **b** *c* `d` e")).toEqual([
      { kind: "text", text: "a " },
      { kind: "strong", text: "b" },
      { kind: "text", text: " " },
      { kind: "em", text: "c" },
      { kind: "text", text: " " },
      { kind: "code", text: "d" },
      { kind: "text", text: " e" },
    ]);
    expect(inline("no **close")).toEqual([{ kind: "text", text: "no **close" }]);
  });

  it("reads headings, rules, paragraphs and nested lists", () => {
    const blocks = parse(
      "# T\n\nline one\nline two\n\n---\n\n## A\n- x\n  - y\n- z\n\n1. one\n   - inner\n2. two\n\n## B\n<b>raw</b>",
    );
    expect(blocks.map((b) => b.kind)).toEqual([
      "heading",
      "paragraph",
      "rule",
      "heading",
      "list",
      "list",
      "heading",
      "paragraph",
    ]);
    expect(plain((blocks[1] as Paragraph).content)).toBe("line one line two");
    expect(blocks[3]).toMatchObject({ level: 2, id: "s1" });
    expect(blocks[6]).toMatchObject({ level: 2, id: "s2" });
    const bullets = blocks[4] as List;
    expect(bullets.items).toHaveLength(2);
    expect(bullets.items[0].children[0].items.map((i) => plain(i.content))).toEqual(["y"]);
    const numbered = blocks[5] as List;
    expect(numbered).toMatchObject({ ordered: true, start: 1 });
    expect(numbered.items).toHaveLength(2);
    expect(numbered.items[0].children[0].ordered).toBe(false);
    // HTML is only text.
    expect(plain((blocks[7] as Paragraph).content)).toBe("<b>raw</b>");
  });

  it("reads both guides into sections", () => {
    for (const code of ["ar", "en"]) {
      const text = readFileSync(path.join(process.cwd(), "seed", "guide", `${code}.md`), "utf8");
      const blocks = parse(text);
      expect(blocks[0]).toMatchObject({ kind: "heading", level: 1 });
      const sections = blocks.filter((b) => b.kind === "heading" && b.level === 2);
      expect(sections.length).toBeGreaterThanOrEqual(13);
    }
  });
});
