/** Setting keys and limits shared by the server and the browser. */

/** A class's list of settings its learners cannot change for themselves. */
export const LOCKED_KEY = "class.locked";

/** The lesson settings a teacher sets for themselves, as the default in their lessons and classes. */
export const LESSON_DEFAULTS = ["games.breaksEnabled"] as const;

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
