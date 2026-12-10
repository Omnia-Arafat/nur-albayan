import { and, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";

import { ConnectFour, MemoryMatch, TicTacToe } from "@/components/screens/break-games";
import { DotsAndBoxes } from "@/components/screens/dots-game";
import { MancalaGame } from "@/components/screens/mancala-game";
import { WordSearch } from "@/components/screens/wordsearch-game";
import { Ladder } from "@/components/screens/ladder";
import { WordWall } from "@/components/screens/word-wall";
import { getDb } from "@/db/client";
import * as s from "@/db/schema";
import { getCatalog } from "@/modules/catalog/service";
import { PLAYABLE, WALL_GAMES } from "@/modules/games/screens";
import { pageTitle } from "@/modules/i18n/title";

export async function generateMetadata(props: PageProps<"/[locale]/games/[game]">) {
  const { locale, game } = await props.params;
  const name = (await getCatalog(await getDb(), locale)).games.find((g) => g.key === game)?.name;
  return name ? { title: name } : pageTitle(locale, "nav.games");
}

/** The screen for each playable game, by its key in seed/games.json (see modules/games/screens). */
const SCREENS: Record<string, (p: { from: string }) => React.ReactNode> = {
  ladder: Ladder,
  xo: TicTacToe,
  connect4: ConnectFour,
  memory: MemoryMatch,
  dots: DotsAndBoxes,
  wordsearch: WordSearch,
  mancala: MancalaGame,
  ...Object.fromEntries(WALL_GAMES.map((g) => [g, ({ from }: { from: string }) => <WordWall game={g} from={from} />])),
};

export default async function Page(props: PageProps<"/[locale]/games/[game]">) {
  const [{ locale, game }, q] = await Promise.all([props.params, props.searchParams]);
  const Screen = SCREENS[game];
  if (!Screen || !PLAYABLE.has(game)) notFound();
  // A game an admin turned off (or one dropped as a repeat) sends old links back to the games list.
  const db = await getDb();
  const [on] = await db
    .select({ key: s.games.key })
    .from(s.games)
    .where(and(eq(s.games.key, game), eq(s.games.enabled, true)));
  if (!on) redirect(`/${locale}/games`);
  const from = Array.isArray(q.from) ? q.from[0] : q.from;
  // An unknown or missing source falls back to "" and the screen shows its empty state with a way back.
  return <Screen from={from === "bank" || (from && /^\d+$/.test(from)) ? from : ""} />;
}
