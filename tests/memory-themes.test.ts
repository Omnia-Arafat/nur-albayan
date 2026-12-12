import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { surprise, THEME_GROUPS, THEME_KEYS, THEMES } from "@/modules/games/memory-themes";

describe("memory picture themes", () => {
  it("lists every theme in a group, each with ten distinct, named items", () => {
    expect(new Set(THEME_KEYS)).toEqual(new Set(Object.keys(THEMES)));
    expect(THEME_GROUPS.length).toBe(5);
    for (const [key, theme] of Object.entries(THEMES)) {
      expect(theme.items, key).toHaveLength(10);
      expect(new Set(theme.items.map((i) => i.key)).size, key).toBe(10);
      expect(new Set(theme.items.map((i) => i.ar)).size, key).toBe(10);
      expect(
        theme.items.some((i) => i.key === theme.cover),
        key,
      ).toBe(true);
      for (const i of theme.items) {
        expect(i.ar && i.en, `${key}/${i.key}`).toBeTruthy();
        expect([i.icon, i.shape, i.glyph].filter(Boolean), `${key}/${i.key}`).toHaveLength(1);
      }
    }
  });

  it("ships a picture file for every picture item", () => {
    const missing = Object.values(THEMES)
      .flatMap((t) => t.items)
      .filter((i) => i.icon && !existsSync(join(process.cwd(), "public/memory", `${i.icon}.svg`)));
    expect(missing).toEqual([]);
  });

  it("surprises with a different theme every time", () => {
    for (let r = 0; r < 1; r += 0.05) expect(surprise("fruits", r)).not.toBe("fruits");
    expect(THEME_KEYS).toContain(surprise("fruits", 0.999));
  });
});
