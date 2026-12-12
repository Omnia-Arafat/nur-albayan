"use client";

import type { HomeworkGame as Game } from "@/modules/homework/shared";
import { REWARD_GAMES, type RewardGame } from "@/modules/games/rewards";
import { WALL_GAMES, type WallGame } from "@/modules/games/screens";

import { HomeworkContext, type HomeworkOf } from "./homework-context";
import { Ladder } from "./ladder";
import { RewardHunt } from "./reward-hunt";
import { WordWall } from "./word-wall";

/** A homework whose teacher chose a word game: that game on all the page's words. */
export function HomeworkGame({ homework, game, page }: { homework: HomeworkOf; game: Game; page: number }) {
  const from = String(page);
  return (
    <HomeworkContext.Provider value={homework}>
      {game === "ladder" ? (
        <Ladder from={from} />
      ) : (REWARD_GAMES as readonly string[]).includes(game) ? (
        <RewardHunt game={game as RewardGame} from={from} />
      ) : (WALL_GAMES as readonly string[]).includes(game) ? (
        <WordWall game={game as WallGame} from={from} />
      ) : null}
    </HomeworkContext.Provider>
  );
}
