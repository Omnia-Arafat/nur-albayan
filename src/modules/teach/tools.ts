/** The teaching tools of the side bar, in their order; the admin and each teacher can hide any of them. */
export const TEACH_TOOLS = [
  "pen",
  "highlighter",
  "arrow",
  "square",
  "ellipse",
  "text",
  "laser",
  "curtain",
  "spotlight",
  "mark",
  "eraser",
] as const;
export type TeachTool = (typeof TEACH_TOOLS)[number];

/** The settings behind the side bar: whether it shows at all, and which tools it leaves out. */
export const TEACH_ENABLED = "teach.toolsEnabled";
export const TEACH_HIDDEN = "teach.toolsHidden";
/** Board mode (the page or the card full screen, for a projector or a class screen), set by the admin and each teacher. */
export const TEACH_BOARD = "teach.boardEnabled";

/**
 * A teacher's own lesson screen: the reward stickers and the report button in its top bar, and whether the
 * lesson menu opens with its guidance unfolded. Each is on unless they switch it off; their learners are not changed.
 */
export const TEACH_PRAISE = "teach.praiseButton";
export const TEACH_REPORT = "teach.reportButton";
export const TEACH_GUIDANCE = "teach.guidanceOpen";
export const TEACH_LESSON_KEYS: readonly string[] = [TEACH_PRAISE, TEACH_REPORT, TEACH_GUIDANCE];

export type TeachToolsView = {
  /** True when the bar shows for this person: staff, and switched on by the site and by them. */
  enabled: boolean;
  /** Tools left out, by the site or by this person. */
  hidden: string[];
  /** Tools the site has left out (a teacher cannot bring these back). */
  siteHidden: string[];
  /** True when this person can put the screen in board mode (the site and they leave it on). */
  board: boolean;
  /** False when the admin has switched the bar off for the whole site. */
  siteEnabled: boolean;
  /** The reward stickers in the lesson's top bar. */
  praise: boolean;
  /** The report button in the lesson's top bar. */
  report: boolean;
  /** The lesson menu's guidance for teachers and parents opens unfolded. */
  guidanceOpen: boolean;
  /** This person's own choices, as settings rows for the settings controls. */
  mine: { key: string; type: string; group: string; value: unknown }[];
};
