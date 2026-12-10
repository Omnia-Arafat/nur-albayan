import type { LessonListItem } from "@/modules/content/service";

import type { LocalProfile } from "./local";

/**
 * The learner's level is the skill they have shown, not a sum of points: each of the book's units with cards to
 * read (the alphabet, the vowels, the madd letters...) is a level, reached once every one of its pages has been
 * read at least once. The level is the furthest unit finished, so a learner who started further on (after the
 * placement test) still holds the level of the units they did finish. Points stay for the session score, the
 * badges and the leaderboards. The names are texts (level.skill.<stage position>), editable as any other text.
 */

export type Unit = {
  /** The stage's position in the book (1 for the alphabet, 2 for unit 1...). */
  position: number;
  title: string;
  /** The unit's pages that have cards to read; the unit is finished once every one has been read. */
  pages: number[];
  done: number;
  stars: number;
};

/** The book's units with this learner's progress (units with no cards to read, like the introduction, are left out). */
export function unitsOf(
  lessons: Pick<LessonListItem, "bookPage" | "drillable" | "stagePosition" | "stageTitle">[],
  me: LocalProfile | null,
): Unit[] {
  const by = new Map<number, Unit>();
  for (const l of lessons) {
    if (l.drillable === 0) continue;
    const u = by.get(l.stagePosition) ?? {
      position: l.stagePosition,
      title: l.stageTitle ?? "",
      pages: [],
      done: 0,
      stars: 0,
    };
    const r = me?.records[String(l.bookPage)];
    u.pages.push(l.bookPage);
    if (r && r.completedCount > 0) u.done++;
    u.stars += r?.stars ?? 0;
    by.set(l.stagePosition, u);
  }
  return [...by.values()].sort((a, b) => a.position - b.position);
}

export const unitDone = (u: Unit) => u.pages.length > 0 && u.done === u.pages.length;

export type SkillLevel = {
  /** 1 for the starting level, then one more per unit. */
  position: number;
  /** The text key of its name. */
  key: string;
  /** The unit that gives this level (none for the starting one). */
  unit: Unit | null;
};

export function skillLevelOf(units: Unit[]) {
  const levels: SkillLevel[] = [
    { position: 1, key: "level.skill.0", unit: null },
    ...units.map((u, i) => ({ position: i + 2, key: `level.skill.${u.position}`, unit: u })),
  ];
  let at = 0;
  units.forEach((u, i) => {
    if (unitDone(u)) at = i + 1;
  });
  const current = levels[at];
  const next = levels[at + 1] ?? null;
  /** Pages still to read in the next level's unit. */
  const left = next?.unit ? next.unit.pages.length - next.unit.done : 0;
  return { levels, current, next, left };
}
