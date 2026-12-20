/** The teacher's guided tours (components/app/tour), by screen. Each is counted as finished or skipped (usage). */
export const TOURS = ["welcome", "dashboard", "student", "settings", "homework", "lesson", "games", "tools"] as const;
export type TourId = (typeof TOURS)[number];
