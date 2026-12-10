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
  "eraser",
] as const;
export type TeachTool = (typeof TEACH_TOOLS)[number];

/** The settings behind the side bar: whether it shows at all, and which tools it leaves out. */
export const TEACH_ENABLED = "teach.toolsEnabled";
export const TEACH_HIDDEN = "teach.toolsHidden";

export type TeachToolsView = {
  /** True when the bar shows for this person: staff, and switched on by the site and by them. */
  enabled: boolean;
  /** Tools left out, by the site or by this person. */
  hidden: string[];
  /** Tools the site has left out (a teacher cannot bring these back). */
  siteHidden: string[];
  /** False when the admin has switched the bar off for the whole site. */
  siteEnabled: boolean;
  /** This person's own choices, as settings rows for the settings controls. */
  mine: { key: string; type: string; group: string; value: unknown }[];
};
