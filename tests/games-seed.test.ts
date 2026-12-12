import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { PLAYABLE } from "@/modules/games/screens";

const games = JSON.parse(readFileSync("seed/games.json", "utf8")) as { key: string; iconKey: string }[];
const icons = new Set(
  (JSON.parse(readFileSync("seed/icons.json", "utf8")) as { icons: { key: string }[] }).icons.map((i) => i.key),
);

describe("shipped games", () => {
  it("each have a screen and an icon (a new one shows before the database is seeded)", () => {
    for (const g of games) {
      expect(PLAYABLE.has(g.key), g.key).toBe(true);
      expect(icons.has(g.iconKey), g.iconKey).toBe(true);
    }
  });
});
