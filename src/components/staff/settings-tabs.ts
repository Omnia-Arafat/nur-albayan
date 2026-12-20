/** The tabs of a teacher's settings page, shared by the page (which reads ?tab=) and the screen. */
export type Tab = "lesson" | "games" | "display" | "tools" | "classes" | "about";
export const TABS: Tab[] = ["lesson", "games", "display", "tools", "classes", "about"];
/** The groups of a teacher's settings for all their readers that each tab holds. */
export const TAB_GROUPS: Partial<Record<Tab, string[]>> = {
  lesson: ["lesson"],
  games: ["games", "sound", "gamification"],
  display: ["display"],
};
/** The tabs shown: no classes tab while the site's classes are off. */
export const tabsFor = (classesAllowed: boolean): Tab[] =>
  classesAllowed ? TABS : TABS.filter((x) => x !== "classes");
export const settingsTab = (asked: string | undefined, classAsked: boolean, classesAllowed = true): Tab => {
  const tabs = tabsFor(classesAllowed);
  return tabs.includes(asked as Tab) ? (asked as Tab) : classAsked && classesAllowed ? "classes" : "lesson";
};
