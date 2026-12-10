import { getDb } from "@/db/client";
import { privateJson } from "@/lib/api";
import { getViewer } from "@/modules/auth/viewer";
import { classSettingsFor } from "@/modules/settings/class";

/** The settings the signed-in person's classes apply on their device; empty for a guest. */
export async function GET() {
  const db = await getDb();
  const viewer = await getViewer(db);
  return privateJson({ settings: viewer ? await classSettingsFor(db, viewer) : {} });
}
