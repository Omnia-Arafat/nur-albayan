/** The tabs of a teacher's settings page, shared by the page (which reads ?tab=) and the screen. */
export type Tab = "lesson" | "games" | "display" | "tools" | "classes" | "about";
export const TABS: Tab[] = ["lesson", "games", "display", "tools", "classes", "about"];
/** The groups of a teacher's settings for all their readers that each tab holds. */
export const TAB_GROUPS: Partial<Record<Tab, string[]>> = {
  lesson: ["lesson"],
  games: ["games", "sound", "gamification"],
  display: ["display"],
};
export const settingsTab = (asked: string | undefined, classAsked: boolean): Tab =>
  TABS.includes(asked as Tab) ? (asked as Tab) : classAsked ? "classes" : "lesson";
