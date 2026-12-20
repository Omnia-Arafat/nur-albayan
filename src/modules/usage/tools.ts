import { TOURS } from "@/modules/onboarding/tours";
import { TEACH_TOOLS } from "@/modules/teach/tools";

/**
 * The site's tools whose use is counted, so the admin sees what is used and what could go. A tool counts once each
 * time it is opened or switched on. Games count as game.<key> (word games and break games alike), so a new game
 * needs no change here.
 */
export const TOOLS = [
  // Teaching
  "board",
  "pen",
  ...TEACH_TOOLS.map((t) => `teach.${t}`),
  "timer",
  "grade",
  "notes",
  "reportPrint",
  "worksheet",
  "placement",
  // Reading and practice
  "scans",
  "shapes",
  "review",
  "mistakes",
  "album",
  "badges",
  "certificates",
  "leaderboard",
  "guide",
  // The guided tours: each finished, or skipped, once per teacher and device.
  ...TOURS.flatMap((id) => [`tour.${id}.done`, `tour.${id}.skip`]),
] as const;

const GAME = /^game\.[a-z0-9-]{1,30}$/;

export const isTool = (key: string) => (TOOLS as readonly string[]).includes(key) || GAME.test(key);
export const isGame = (key: string) => GAME.test(key);

/** Teachers who used a tool in the period: under this many, the page says "fewer than" instead of the number. */
export const MIN_GROUP = 5;
/** A tool used by fewer than this share of the active teachers in the period is marked as one that could go. */
export const RARE_SHARE = 0.1;
