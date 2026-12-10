import "server-only";

import type { Db } from "@/db/client";
import type { Viewer } from "@/modules/auth/viewer";
import { settingsAt } from "@/modules/settings/service";

import { TEACH_ENABLED, TEACH_HIDDEN, type TeachToolsView } from "./tools";

const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Staff are the people who see the teaching tools: teachers and admins. */
export const isStaff = (viewer: Viewer) => viewer.permissions.includes("reports.view");

/**
 * The side bar as one staff member sees it: the site's choice (admin settings) first, then their own. The bar
 * shows only if both leave it on, and a tool is left out if either hides it.
 */
export async function teachToolsFor(db: Db, viewer: Viewer): Promise<TeachToolsView> {
  const [site, own] = await Promise.all([
    settingsAt(db, "platform", null),
    settingsAt(db, "teacher", viewer.profileId),
  ]);
  const at = (rows: typeof site, key: string) => rows.find((r) => r.key === key)?.value;
  const siteEnabled = at(site, TEACH_ENABLED) !== false;
  const siteHidden = list(at(site, TEACH_HIDDEN));
  const mineOn = at(own, TEACH_ENABLED) !== false;
  return {
    enabled: isStaff(viewer) && siteEnabled && mineOn,
    hidden: [...new Set([...siteHidden, ...list(at(own, TEACH_HIDDEN))])],
    siteHidden,
    siteEnabled,
    mine: own
      .filter((r) => r.group === "teach")
      .map((r) => ({ key: r.key, type: r.type, group: r.group, value: r.value })),
  };
}
