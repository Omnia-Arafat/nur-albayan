import { getDb } from "@/db/client";
import { placementCards } from "@/modules/content/placement";

/** A fresh placement test: 30 words spread over the book (different each time, so never cached). */
export async function GET() {
  const db = await getDb();
  return Response.json({ words: await placementCards(db) }, { headers: { "cache-control": "no-store" } });
}
