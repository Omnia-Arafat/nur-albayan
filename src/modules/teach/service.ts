import "server-only";

import type { Db } from "@/db/client";
import type { Viewer } from "@/modules/auth/viewer";
import { settingsAt } from "@/modules/settings/service";

import { TIMER_ENABLED, TIMER_PRESETS, type TimerView } from "./timer";
import { TEACH_BOARD, TEACH_ENABLED, TEACH_HIDDEN, type TeachToolsView } from "./tools";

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
    board: at(site, TEACH_BOARD) !== false && at(own, TEACH_BOARD) !== false,
    siteHidden,
    siteEnabled,
    mine: own
      .filter((r) => r.group === "teach")
      .map((r) => ({ key: r.key, type: r.type, group: r.group, value: r.value })),
  };
}

/**
 * The class timer as one staff member sees it: on only if the site and they leave it on; their own ready-made
 * times when they have set them, else the site's.
 */
export async function timerFor(db: Db, viewer: Viewer): Promise<TimerView> {
  const [site, own] = await Promise.all([
    settingsAt(db, "platform", null),
    settingsAt(db, "teacher", viewer.profileId),
  ]);
  const row = (rows: typeof site, key: string) => rows.find((r) => r.key === key);
  const siteEnabled = row(site, TIMER_ENABLED)?.value !== false;
  const times = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : []);
  const mineTimes = row(own, TIMER_PRESETS);
  const presets = mineTimes?.isSet ? times(mineTimes.value) : times(row(site, TIMER_PRESETS)?.value);
  return {
    enabled: isStaff(viewer) && siteEnabled && row(own, TIMER_ENABLED)?.value !== false,
    presets: presets.length ? presets : [60, 180, 300],
    siteEnabled,
    mine: own
      .filter((r) => r.group === "timer")
      // A teacher who has not chosen their own times starts from the site's.
      .map((r) => ({
        key: r.key,
        type: r.type,
        group: r.group,
        value: r.key === TIMER_PRESETS && !r.isSet ? presets : r.value,
      })),
  };
}
