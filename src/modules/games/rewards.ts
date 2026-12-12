/**
 * Treasure chests and fishing: each word read right opens a chest or lands a fish, and what it holds adds to the
 * round's score. "fixed" gives the same reward every time; "random" draws one per word, the same for that word in
 * that round (so a re-render never changes a prize already shown).
 */
export const REWARD_GAMES = ["treasure", "fishing"] as const;
export type RewardGame = (typeof REWARD_GAMES)[number];
export type RewardMode = "random" | "fixed";

/** A chest holds points or double points; a fish is small, medium or big. */
export type Reward = { kind: "single" | "double" | "small" | "medium" | "big"; points: number };

export const REWARDS: Record<RewardGame, Reward[]> = {
  treasure: [
    { kind: "single", points: 10 },
    { kind: "double", points: 20 },
  ],
  fishing: [
    { kind: "small", points: 5 },
    { kind: "medium", points: 10 },
    { kind: "big", points: 15 },
  ],
};

/** The reward every right read gives when the teacher set rewards to "fixed". */
const FIXED: Record<RewardGame, Reward["kind"]> = { treasure: "single", fishing: "medium" };

/** A number in [0, 1) from a word and a round: stable, spread evenly enough for a classroom game. */
export function draw(id: string, round: number) {
  let h = 2166136261 ^ round;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10007) / 10007;
}

export function rewardFor(game: RewardGame, mode: RewardMode, id: string, round: number): Reward {
  const all = REWARDS[game];
  if (mode === "fixed") return all.find((r) => r.kind === FIXED[game]) ?? all[0];
  return all[Math.floor(draw(id, round) * all.length)];
}

/** The most a round can score: every word of the largest page at the top reward, with room to spare. */
const MAX_BEST = 100_000;

/**
 * Best scores as a device sent them, kept only when well formed (a known game, a page number or the bank, a whole
 * score in range), so an account never stores anything else under this field.
 */
export function cleanBest(raw: Record<string, unknown> | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw ?? {}).slice(0, 2000)) {
    if (!/^(?:treasure|fishing):(?:[1-9]\d{0,2}|bank)$/.test(k)) continue;
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > MAX_BEST) continue;
    out[k] = v;
  }
  return out;
}

/** Two sets of best scores together: each game and page keeps the higher one. */
export function mergeBest(a: Record<string, number>, b: Record<string, number>) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}

/** The key a learner's best score is kept under: one per game and page (or the mistake bank). */
export const bestKey = (game: RewardGame, from: string) => `${game}:${from}`;
