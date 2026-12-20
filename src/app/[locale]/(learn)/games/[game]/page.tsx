import { notFound, redirect } from "next/navigation";

import { ConnectFour, TicTacToe } from "@/components/screens/break-games";
import { MemoryMatch } from "@/components/screens/memory-game";
import { DotsAndBoxes } from "@/components/screens/dots-game";
import { MancalaGame } from "@/components/screens/mancala-game";
import { RewardHunt } from "@/components/screens/reward-hunt";
import { RockPaperScissors } from "@/components/screens/rps-game";
import { TeacherSays } from "@/components/screens/teacher-says";
import { WordSearch } from "@/components/screens/wordsearch-game";
import { Ladder } from "@/components/screens/ladder";
import { ChaseGame } from "@/components/screens/chase-game";
import { WordWall } from "@/components/screens/word-wall";
import { REWARD_GAMES } from "@/modules/games/rewards";
import { PLAYABLE, WALL_GAMES } from "@/modules/games/screens";
import { pageTitle } from "@/modules/i18n/title";
import { cachedCatalog } from "@/modules/site/cached";

export async function generateMetadata(props: PageProps<"/[locale]/games/[game]">) {
  const { locale, game } = await props.params;
  const name = (await cachedCatalog(locale)).games.find((g) => g.key === game)?.name;
  return name ? { title: name } : pageTitle(locale, "nav.games");
}

/** The screen for each playable game, by its key in seed/games.json (see modules/games/screens). */
const SCREENS: Record<string, (p: { from: string }) => React.ReactNode> = {
  ladder: Ladder,
  chase: ChaseGame,
  xo: TicTacToe,
  connect4: ConnectFour,
  memory: MemoryMatch,
  dots: DotsAndBoxes,
  wordsearch: WordSearch,
  mancala: MancalaGame,
  teacherSays: TeacherSays,
  rps: RockPaperScissors,
  ...Object.fromEntries(
    REWARD_GAMES.map((g) => [g, ({ from }: { from: string }) => <RewardHunt game={g} from={from} />]),
  ),
  ...Object.fromEntries(WALL_GAMES.map((g) => [g, ({ from }: { from: string }) => <WordWall game={g} from={from} />])),
};

export default async function Page(props: PageProps<"/[locale]/games/[game]">) {
  const [{ locale, game }, q] = await Promise.all([props.params, props.searchParams]);
  const Screen = SCREENS[game];
  if (!Screen || !PLAYABLE.has(game)) notFound();
  // A game an admin turned off (or one dropped as a repeat) sends old links back to the games list.
  // The catalog lists the enabled games only.
  const on = (await cachedCatalog(locale)).games.some((g) => g.key === game);
  if (!on) redirect(`/${locale}/games`);
  const from = Array.isArray(q.from) ? q.from[0] : q.from;
  // An unknown or missing source falls back to "" and the screen shows its empty state with a way back.
  return <Screen from={from === "bank" || (from && /^\d+$/.test(from)) ? from : ""} />;
}
