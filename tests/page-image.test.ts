import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { pageScan, SCANNED_PAGES } from "@/modules/book/page-image";

describe("book page scans", () => {
  it("has a picture and a thumbnail for every page it names", () => {
    for (let p = SCANNED_PAGES.first; p <= SCANNED_PAGES.last; p++)
      for (const thumb of [false, true])
        expect(existsSync(path.join("public", pageScan(p, thumb)!)), `page ${p}`).toBe(true);
  });

  it("names none outside the book", () => {
    expect(pageScan(0)).toBeNull();
    expect(pageScan(SCANNED_PAGES.last + 1)).toBeNull();
    expect(pageScan(2.5)).toBeNull();
  });
});
