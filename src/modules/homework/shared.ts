import { z } from "zod";

import { REWARD_GAMES } from "@/modules/games/rewards";
import { WALL_GAMES } from "@/modules/games/screens";

/** A calendar day, YYYY-MM-DD. */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** What a homework asks for: the page's challenge, or one of the word games played on all the page's words. */
export const HOMEWORK_GAMES = ["challenge", "ladder", ...WALL_GAMES, ...REWARD_GAMES] as const;
export type HomeworkGame = (typeof HOMEWORK_GAMES)[number];

/** What the teacher types to set one page as homework for one learner. */
export const homeworkInput = z.object({
  studentName: z.string().trim().min(1).max(80),
  bookPage: z.number().int().positive().max(999),
  dueOn: day,
  game: z.enum(HOMEWORK_GAMES).default("challenge"),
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
};

export type HomeworkStatus = "done" | "waiting" | "late";

/** Done once the challenge was finished; late when the due day has passed (by `today`, the viewer's day) undone. */
export const statusOf = (h: Pick<HomeworkRow, "doneAt" | "dueOn">, today: string): HomeworkStatus =>
  h.doneAt ? "done" : today > h.dueOn ? "late" : "waiting";

/** The viewer's own calendar day, YYYY-MM-DD. */
export const localDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The link a teacher hands the learner. */
export const homeworkPath = (locale: string, token: string) => `/${locale}/hw/${token}`;
