import data from "../../seed/characters.json";

/** A reading friend the learner can pick (seed/characters.json). */
export type Character = { key: string; gender: "f" | "m"; palette: string };

export const CHARACTERS = data.characters as Character[];
export const DEFAULT_CHARACTER = data.default;

/** Profile setting that holds the learner's pick. */
export const COMPANION_SETTING = "companion";

export const characterOf = (key: unknown): Character =>
  CHARACTERS.find((c) => c.key === key) ?? CHARACTERS.find((c) => c.key === DEFAULT_CHARACTER) ?? CHARACTERS[0];

export const characterImage = (key: string) => `/characters/${key}.svg`;
