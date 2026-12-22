import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

/**
 * The recorded sound of the cards: one MP3 for a card, named by the card's id (p010-r01-i1.mp3), flat in
 * public/card-audio. Read at build time (next.config.ts), by the check of the files' names, and by the tests, so it
 * imports nothing from the app and reads no folder at request time.
 */
export const CARD_AUDIO_DIR = "public/card-audio";
/** Where the files are served from. */
export const CARD_AUDIO_PATH = "/card-audio";

/** A card's id as the dataset names it: page, row, item. */
export const CARD_ID = /^p\d{3}-r\d{2}-i\d+$/;

/** What the build keeps of the folder: card id to a short hash of the file's bytes (so a new recording is a new URL). */
export type CardAudioManifest = ReadonlyMap<string, string>;

/**
 * The folder's recordings and the files that are not one (wrong extension, capital letters, a name that is no card's
 * shape). A name starting with a dot (the folder's placeholder) is left alone. A folder that is missing is empty.
 */
export function scanCardAudio(dir: string) {
  let files: { name: string; isFile(): boolean }[] = [];
  try {
    files = readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
  } catch {
    // No folder yet: no recordings.
  }
  const recorded: [string, string][] = [];
  const stray: string[] = [];
  for (const file of files) {
    const { name } = file;
    if (name.startsWith(".")) continue;
    const id = name.slice(0, -".mp3".length);
    if (file.isFile() && name.endsWith(".mp3") && CARD_ID.test(id))
      recorded.push([
        id,
        createHash("sha1")
          .update(readFileSync(`${dir}/${name}`))
          .digest("hex")
          .slice(0, 8),
      ]);
    else stray.push(name);
  }
  return { recorded, stray };
}

/** The list as one compact text for the build to write into the server code: "p010-r01-i1:3fa9c1d2,...". */
export const manifestText = (recorded: readonly (readonly [string, string])[]) =>
  recorded.map(([id, hash]) => `${id}:${hash}`).join(",");

/** The list read back from its text; anything that is not an id and a hash is left out. */
export function parseManifest(text: string | undefined): CardAudioManifest {
  const out = new Map<string, string>();
  for (const part of (text ?? "").split(",")) {
    const [id, hash] = part.split(":");
    if (id && hash && CARD_ID.test(id) && /^[0-9a-f]+$/.test(hash)) out.set(id, hash);
  }
  return out;
}

/** The address of a card's recording; the hash in it makes a re-recorded file a new address. */
export const cardAudioUrl = (id: string, hash: string) => `${CARD_AUDIO_PATH}/${id}.mp3?v=${hash}`;

/**
 * What is wrong in the folder, one line per file, each naming the file: a file that is not `<card id>.mp3` (another
 * extension, capital letters, a folder) and a well-named file whose id is no card of a challenge. Empty: all is well.
 */
export function cardAudioProblems(dir: string, knownIds: ReadonlySet<string>) {
  const { recorded, stray } = scanCardAudio(dir);
  return [
    ...stray.map((name) => `${name}: not named <card id>.mp3 (lower case, like p010-r01-i1.mp3)`),
    ...recorded
      .filter(([id]) => !knownIds.has(id))
      .map(([id]) => `${id}.mp3: no challenge card has the id ${id}, so it would never play`),
  ];
}
