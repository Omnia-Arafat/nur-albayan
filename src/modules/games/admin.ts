import "server-only";

import { asc, eq } from "drizzle-orm";

import type { Db } from "@/db/client";
import * as s from "@/db/schema";

/** Every game with its name in the locale (else the default locale's) and whether the site has it on. */
export async function allGames(db: Db, locale: string) {
  const [games, names, [def]] = await Promise.all([
    db.select().from(s.games).orderBy(asc(s.games.position)),
    db.select().from(s.gamesI18n),
    db.select().from(s.locales).where(eq(s.locales.isDefault, true)),
  ]);
  const nameOf = (key: string) =>
    (
      names.find((n) => n.entityKey === key && n.locale === locale) ??
      names.find((n) => n.entityKey === key && n.locale === def?.code)
    )?.name ?? key;
  return games.map((g) => ({
    key: g.key,
    kind: g.kind,
    name: nameOf(g.key),
    iconKey: g.iconKey,
    fillTokenKey: g.fillTokenKey,
    enabled: g.enabled,
  }));
}

export type AdminGame = Awaited<ReturnType<typeof allGames>>[number];

/** Switches a game on or off for the whole site; false when there is no such game. */
export async function setGameEnabled(db: Db, key: string, enabled: boolean) {
  const out = await db.update(s.games).set({ enabled }).where(eq(s.games.key, key)).returning({ key: s.games.key });
  return out.length > 0;
}
