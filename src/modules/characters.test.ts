import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { loadSeed } from "@/db/seed/files";

import { CHARACTERS, characterOf, DEFAULT_CHARACTER } from "./characters";

const seed = loadSeed();
const MOMENTS = ["streak", "page", "level", "next"];

describe("reading friends", () => {
  it("has a picture for each friend, and a safe one: no scripts or outside links", () => {
    for (const c of CHARACTERS) {
      const file = join(process.cwd(), "public", "characters", `${c.key}.svg`);
      expect(existsSync(file), c.key).toBe(true);
      expect(readFileSync(file, "utf8")).not.toMatch(/<script|\son\w+=|href=/i);
    }
  });

  it("falls back to the default friend for an unknown pick", () => {
    expect(characterOf("nobody").key).toBe(DEFAULT_CHARACTER);
    expect(characterOf(undefined).key).toBe(DEFAULT_CHARACTER);
  });

  it("has a name, a close label and lines for every moment, in every locale and both genders", () => {
    for (const l of seed.locales.map((x) => x.code)) {
      const app = seed.uiMessages[l].app;
      const missing = [
        ...CHARACTERS.map((c) => `companion.name.${c.key}`),
        ...["f", "m"].flatMap((g) => [`companion.${g}.close`, ...MOMENTS.map((m) => `companion.${g}.${m}.1`)]),
      ].filter((k) => !app[k]);
      expect(missing, l).toEqual([]);
    }
  });
});
