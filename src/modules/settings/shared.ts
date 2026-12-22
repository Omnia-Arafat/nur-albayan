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
 * Whether the site offers classes at all (the administrator's switch). Off: no teacher works with classes, no class
 * is opened, no student signs in with a class code, and class leaderboards and class settings are not applied.
 * Classes, members and codes stay stored for when it is on again.
 */
export const SITE_CLASSES_KEY = "site.classes";
/** Settings that only mean something with classes: hidden while the site's classes are off. */
export const CLASS_ONLY_KEYS = [CLASSES_KEY, LOCKED_KEY, "gamification.leaderboardEnabled"];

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

/**
 * Whether a teacher's students hear the recorded sound of the cards (a teacher's own setting only: no scope lets a
 * device, a student, a class or the platform turn it on, so a guest never has it). Staff always have the sound.
 */
export const CARD_SOUND_KEY = "lesson.cardSound";

/** The longest text setting (the site's announcement). */
export const TEXT_MAX = 280;

/** A setting's value as a list of keys (anything else in it is left out). */
export const stringList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

/** A setting's value as a list of whole numbers (anything else in it is left out). */
export const numberList = (v: unknown): number[] =>
  Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : [];
