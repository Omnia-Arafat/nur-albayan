import { z } from "zod";

import { getDb } from "@/db/client";
import { body, json } from "@/lib/api";
import { wordsByIds } from "@/modules/content/service";

const ask = z.object({ ids: z.array(z.uuid()).max(5000) });

/** Words by item id (the book's own content), for the words album. */
export async function POST(req: Request) {
  const b = await body(req, ask);
  if (b.error) return b.error;
  const db = await getDb();
  const ids = [...new Set(b.data.ids)];
  const words = [];
  for (let i = 0; i < ids.length; i += 1000) words.push(...(await wordsByIds(db, ids.slice(i, i + 1000))));
  return json({ words });
}
