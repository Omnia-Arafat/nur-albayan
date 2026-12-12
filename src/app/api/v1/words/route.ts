import { z } from "zod";

import { getDb } from "@/db/client";
import { body, json } from "@/lib/api";
import { WORDS_PER_ASK } from "@/lib/rate-limit";
import { wordsByIds } from "@/modules/content/service";

const ask = z.object({ ids: z.array(z.uuid()).max(WORDS_PER_ASK) });

/** Words by item id (the book's own content), for the words album. */
export async function POST(req: Request) {
  const b = await body(req, ask);
  if (b.error) return b.error;
  const db = await getDb();
  const ids = [...new Set(b.data.ids)];
  // A POST is never cached by the CDN; the words are the book's own, the same for everyone.
  return json({ words: await wordsByIds(db, ids) });
}
