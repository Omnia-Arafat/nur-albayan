import { z } from "zod";

import { REWARD_GAMES } from "@/modules/games/rewards";
import { dayKey } from "@/modules/progress/local";
import { WALL_GAMES } from "@/modules/games/screens";

/** A calendar day, YYYY-MM-DD. */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** What a homework asks for: the page's challenge, or one of the word games played on all the page's words. */
export const HOMEWORK_GAMES = ["challenge", "ladder", ...WALL_GAMES, ...REWARD_GAMES] as const;
export type HomeworkGame = (typeof HOMEWORK_GAMES)[number];

/**
 * How a homework is read aloud: not recorded ("none"), the whole page in one recording ("page"), or one recording
 * per card, each marked Right or Try again by the parent ("cards"). Recording goes with the challenge only.
 */
export const AUDIO_MODES = ["none", "page", "cards"] as const;
export type AudioMode = (typeof AUDIO_MODES)[number];

/** A recorded homework's link and recordings last this many days from its making. */
export const HOMEWORK_AUDIO_DAYS = 15;
/** The longest recording of a whole page, and of one card. */
export const PAGE_MAX_MS = 5 * 60_000;
export const CARD_MAX_MS = 30_000;
/** The largest file kept for a whole page, and for one card (a little above what the longest one needs). */
export const PAGE_MAX_BYTES = 3 * 1024 * 1024;
export const CARD_MAX_BYTES = 500 * 1024;
/** The recording formats kept: Chrome and Android record WebM, Safari and the iPhone MP4. */
export const AUDIO_TYPES = ["audio/webm", "audio/mp4", "audio/ogg"] as const;
/** The bit rate asked of the browser's recorder: speech stays clear and a page stays small. */
export const AUDIO_BITS = 32_000;

/**
 * Whether a homework can let the learner hear the recorded cards: the page's challenge, read on its own or card by
 * card into a recording, but never a word game and never the whole page read in one recording.
 */
export const cardSoundFits = (game: HomeworkGame, audioMode: AudioMode) => game === "challenge" && audioMode !== "page";

/** What the teacher types to set one page as homework for one learner. */
export const homeworkInput = z
  .object({
    studentName: z.string().trim().min(1).max(80),
    bookPage: z.number().int().positive().max(999),
    dueOn: day,
    game: z.enum(HOMEWORK_GAMES).default("challenge"),
    audioMode: z.enum(AUDIO_MODES).default("none"),
    /** The learner hears the recorded cards (only on the cards that have a recording; see cardSoundFits). */
    cardSound: z.boolean().default(false),
  })
  .refine((h) => h.audioMode === "none" || h.game === "challenge", {
    message: "recording goes with the challenge",
    path: ["audioMode"],
  })
  .refine((h) => !h.cardSound || cardSoundFits(h.game, h.audioMode), {
    message: "card sound goes with the challenge or recording card by card",
    path: ["cardSound"],
  });
export type HomeworkInput = z.infer<typeof homeworkInput>;

/** One homework as its teacher sees it. */
export type HomeworkRow = {
  token: string;
  studentName: string;
  bookPage: number;
  game: HomeworkGame;
  dueOn: string;
  doneAt: string | null;
  createdAt: string;
  audioMode: AudioMode;
  cardSound: boolean;
  submittedAt: string | null;
  review: "accepted" | "redo" | null;
};

/** "review": recordings sent and waiting for the teacher to listen. */
export type HomeworkStatus = "done" | "review" | "waiting" | "late";

/**
 * Done once the challenge was finished (a recorded homework: once the teacher accepted it); waiting for the teacher
 * once recordings were sent; late when the due day has passed (by `today`, the viewer's day) undone.
 */
export const statusOf = (
  h: Pick<HomeworkRow, "doneAt" | "dueOn"> & Partial<Pick<HomeworkRow, "audioMode" | "submittedAt" | "review">>,
  today: string,
): HomeworkStatus => {
  if (h.audioMode && h.audioMode !== "none") {
    if (h.review === "accepted") return "done";
    if (h.submittedAt) return "review";
    return today > h.dueOn ? "late" : "waiting";
  }
  return h.doneAt ? "done" : today > h.dueOn ? "late" : "waiting";
};

/** When a recorded homework's link and recordings end. */
export const audioEndsAt = (createdAt: Date | string) =>
  new Date(new Date(createdAt).getTime() + HOMEWORK_AUDIO_DAYS * 86_400_000);

/** The viewer's own calendar day, YYYY-MM-DD. */
export const localDay = (d = new Date()) => dayKey(d);

/** The link a teacher hands the learner. */
export const homeworkPath = (locale: string, token: string) => `/${locale}/hw/${token}`;
