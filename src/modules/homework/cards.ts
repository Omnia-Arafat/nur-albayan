import type { Lesson } from "@/modules/content/service";

/**
 * The cards a page's challenge deals, in the page's order: every item that can be drilled, outside the rule
 * definitions (as the challenge's deck, see card-session.ts). A recorded homework reads these one by one.
 */
export const challengeItems = (lesson: Pick<Lesson, "sections">) =>
  lesson.sections.flatMap((s) =>
    s.kind === "rule_definition" ? [] : s.items.filter((it) => it.isDrillable).map((it) => it.id),
  );
