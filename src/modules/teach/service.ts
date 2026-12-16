import "server-only";

import type { Db } from "@/db/client";
import type { Viewer } from "@/modules/auth/viewer";
import { settingsAt } from "@/modules/settings/service";

/** The platform's settings rows, as settingsAt gives them; a caller may pass ones it already holds (kept). */
type SiteRows = Awaited<ReturnType<typeof settingsAt>>;

import { TIMER_ENABLED, TIMER_PRESETS, type TimerView } from "./timer";
import {
  TEACH_BOARD,
  TEACH_ENABLED,
  TEACH_GUIDANCE,
  TEACH_HIDDEN,
  TEACH_PRAISE,
  TEACH_REPORT,
  type TeachToolsView,
} from "./tools";

const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Staff are teachers and admins: they keep their own choices for the teaching tools and the timer. */
export const isStaff = (viewer: Viewer) => viewer.permissions.includes("reports.view");

/** A staff member's own settings rows; anyone else (a visitor or a student) has none and follows the site. */
const ownRows = (db: Db, viewer: Viewer | null) =>
  viewer && isStaff(viewer) ? settingsAt(db, "teacher", viewer.profileId) : Promise.resolve([]);

/**
 * The side bar as one person sees it: the site's choice (admin settings) first, then a staff member's own. It
 * shows for everyone, visitors included, unless the site (or, for staff, they) switch it off; a tool is left
 * out if either hides it.
 */
export async function teachToolsFor(db: Db, viewer: Viewer | null, siteRows?: SiteRows): Promise<TeachToolsView> {
  const [site, own] = await Promise.all([siteRows ?? settingsAt(db, "platform", null), ownRows(db, viewer)]);
  const at = (rows: typeof site, key: string) => rows.find((r) => r.key === key)?.value;
  const siteEnabled = at(site, TEACH_ENABLED) !== false;
  const siteHidden = list(at(site, TEACH_HIDDEN));
  const mineOn = at(own, TEACH_ENABLED) !== false;
  return {
    enabled: siteEnabled && mineOn,
    hidden: [...new Set([...siteHidden, ...list(at(own, TEACH_HIDDEN))])],
    board: at(site, TEACH_BOARD) !== false && at(own, TEACH_BOARD) !== false,
    siteHidden,
    siteEnabled,
    praise: at(own, TEACH_PRAISE) !== false,
    report: at(own, TEACH_REPORT) !== false,
    guidanceOpen: at(own, TEACH_GUIDANCE) !== false,
    mine: own
      .filter((r) => r.group === "teach")
      .map((r) => ({ key: r.key, type: r.type, group: r.group, value: r.value })),
  };
}

/**
 * The class timer as one person sees it: on for everyone, visitors included, unless the site (or, for staff,
 * they) switch it off; a staff member's own ready-made times when they have set them, else the site's.
 */
export async function timerFor(db: Db, viewer: Viewer | null, siteRows?: SiteRows): Promise<TimerView> {
  const [site, own] = await Promise.all([siteRows ?? settingsAt(db, "platform", null), ownRows(db, viewer)]);
  const row = (rows: typeof site, key: string) => rows.find((r) => r.key === key);
  const siteEnabled = row(site, TIMER_ENABLED)?.value !== false;
  const times = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : []);
  const mineTimes = row(own, TIMER_PRESETS);
  const presets = mineTimes?.isSet ? times(mineTimes.value) : times(row(site, TIMER_PRESETS)?.value);
  return {
    enabled: siteEnabled && row(own, TIMER_ENABLED)?.value !== false,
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
