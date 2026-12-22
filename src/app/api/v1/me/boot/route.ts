import { getDb } from "@/db/client";
import { privateJson } from "@/lib/api";
import { meFor } from "@/modules/auth/me";
import { getViewer } from "@/modules/auth/viewer";
import { classSettingsFor } from "@/modules/settings/class";
import { cachedPlatformSettings } from "@/modules/site/cached";
import { teachToolsFor, timerFor } from "@/modules/teach/service";

/**
 * What a page asks about the visitor as it opens, in one request instead of four: who they are (GET /me), their
 * class's settings, the class timer and the teaching tools. The visitor is looked up once, and the site's own
 * settings come from what the server keeps. Later changes ask each one's own address again.
 */
export async function GET() {
  const db = await getDb();
  const [viewer, site] = await Promise.all([getViewer(db), cachedPlatformSettings()]);
  const [me, classSettings, timer, teachTools] = await Promise.all([
    meFor(db, viewer, site),
    viewer ? classSettingsFor(db, viewer) : Promise.resolve({}),
    timerFor(db, viewer, site),
    teachToolsFor(db, viewer, site),
  ]);
  return privateJson({ me, classSettings: { settings: classSettings }, timer, teachTools });
}
