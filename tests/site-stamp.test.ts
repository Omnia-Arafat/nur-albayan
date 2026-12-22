import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, expect, test, vi } from "vitest";

import { siteStamp, stampSite } from "@/modules/site/stamp";

afterEach(() => vi.restoreAllMocks());

test("a change to the site leaves a new stamp that a restarted server still reads", async () => {
  vi.spyOn(process, "cwd").mockReturnValue(mkdtempSync(join(tmpdir(), "nb-stamp-")));
  expect(siteStamp()).toBe("0");
  stampSite();
  const first = siteStamp();
  expect(first).not.toBe("0");
  stampSite();
  const second = siteStamp();
  expect(second).not.toBe(first);
  // A fresh copy of the module stands for a new server process.
  vi.resetModules();
  expect((await import("@/modules/site/stamp")).siteStamp()).toBe(second);
});
