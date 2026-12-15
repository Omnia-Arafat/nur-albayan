/** Setting keys and limits shared by the server and the browser. */

/** A class's list of settings its learners cannot change for themselves. */
export const LOCKED_KEY = "class.locked";

/**
 * Groups a teacher sets in their own sections (teaching tools, the timer, whether they use classes), or that belong
 * to a class (the lock).
 */
const OWN_SECTIONS = ["teach", "timer", "lock", "classes"];

/** Whether a teacher works with classes (join codes, students signing in) or only with the readers in their account. */
export const CLASSES_KEY = "teacher.classes";

/**
 * Whether a setting is one a teacher sets for all their readers at once (their own device's and their classes'
 * students'): every reader, lesson and game setting, but not the teaching tools, the timer, or a class's lists
 * (its hidden games and its lock).
 */
export const isReaderDefault = (d: { type: string; group: string }) =>
  !OWN_SECTIONS.includes(d.group) && d.type !== "json";

/** The settings a teacher may lock for a class: those a learner can otherwise change on their settings page. */
export const LOCKABLE = [
  "display.themeMode",
  "display.fontScale",
  "display.numerals",
  "display.spacing",
  "display.highContrast",
  "display.colourCues",
  "lesson.speedTimer",
  "lesson.speedTimerSeconds",
  "lesson.sessionLength",
  "games.breaksEnabled",
  "lesson.remediationDrillMode",
  "gamification.hideScores",
  "sound.enabled",
] as const;

/** The longest text setting (the site's announcement). */
export const TEXT_MAX = 280;
